import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInitialPermissionState,createPermissionStore,encodePermissionState,decodePermissionState,MAX_AUDIT_LIMIT} from '../candidates/permissions/store.mjs';
import {encodePartitions,decodePartitions} from '../candidates/permissions/partition-codec.mjs';
import {createPartitionedPermissionStore} from '../candidates/permissions/partition-storage.mjs';
import {createAuditArchive,openAuditArchive} from '../candidates/permissions/audit-archive.mjs';
import {createFileAuditArchive} from '../candidates/permissions/audit-archive-file.mjs';
import {createFilePermissionRepository} from '../candidates/permissions/partition-file-repository.mjs';
import {syntheticDirectory} from '../scripts/performance/permission-capacity.mjs';
const session={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'}, now=()=> '2026-12-14T00:00:00.000Z',limit=1001;
function request(state){
 const i=state.revision,m=state.directory.memberships[i%2];
 return {companyId:m.companyId,employeeId:m.employeeId,expectedRevision:i,requestId:'long-audit-'+String(i).padStart(8,'0'),active:!m.active,roles:m.roles,grants:m.grants};
}
let baseline;
function fixture(){
 if(baseline)return structuredClone(baseline);
 let state=createInitialPermissionState(syntheticDirectory(2,'expanded'));
 const store=createPermissionStore({readSession:()=>session,readState:()=>state,compareAndSwap:(rev,next)=>{assert.equal(rev,state.revision);state=next;return true;},now});
 const first=request(state);
 for(let i=0;i<1000;i++)assert.ok(store.saveMembership(request(state)).ok);
 assert.equal(store.saveMembership(request(state)).reason,'audit-capacity');
 baseline={state,first};return structuredClone(baseline);
}
test('預設仍拒絕第1001次，明確擴充的分區儲存可完成且保留歷史',()=>{
 const {state,first}=fixture(),next=request(state);let bundle=encodePartitions(state),writes=0;
 const adapters={tryLock:()=>true,releaseLock:()=>{},readBundle:()=>structuredClone(bundle),replaceBundle:b=>{bundle=structuredClone(b);writes++;return true;},readSession:()=>session,now};
 const store=createPartitionedPermissionStore({...adapters,auditLimit:limit});
 assert.deepEqual(store.saveMembership(next),{ok:true,replayed:false,revision:1001});
 const after=decodePartitions(bundle,40000,limit);
 assert.equal(after.audit.length,1001);assert.deepEqual(after.audit.slice(0,1000),state.audit);
 assert.deepEqual(store.saveMembership(first),{ok:true,replayed:true,revision:1});
 assert.equal(store.saveMembership({...first,active:!first.active}).reason,'request-reused');
 assert.equal(store.saveMembership(request(after)).reason,'audit-capacity');assert.equal(writes,1);
 assert.throws(()=>decodePartitions(bundle),/partition-invalid/);
 assert.throws(()=>encodePermissionState(after),/state-invalid/);
 assert.deepEqual(decodePermissionState(encodePermissionState(after,limit),limit),after);
 const bad=structuredClone(after);bad.audit[1000].requestId=bad.audit[0].requestId;
 assert.throws(()=>encodePermissionState(bad,limit),/audit-duplicate/);
});
test('跨千筆保存包及檔案副本核對早期及最新請求，無任何現行寫入',t=>{
 const {state:initial,first}=fixture();let state=initial;
 const core=createPermissionStore({readSession:()=>session,readState:()=>state,compareAndSwap:(_,next)=>{state=next;return true;},now,auditLimit:limit});
 const last=request(state);assert.ok(core.saveMembership(last).ok);
 const archive=createAuditArchive(state,1001,40000,limit),reader=openAuditArchive(archive,state,40000,limit);
 assert.equal(reader.count,1001);assert.deepEqual(reader.lookup(last.companyId,last.requestId),{revision:1001});
 assert.throws(()=>openAuditArchive(archive,state));
 const root=mkdtempSync(join(tmpdir(),'wp-audit-expanded-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const bundle=encodePartitions(state,40000,limit);let held=false;
 const repository={tryLock:()=>{assert.equal(held,false);held=true;return true;},releaseLock:()=>{held=false;},readBundle:()=>{assert.ok(held);return structuredClone(bundle);}};
 const file=()=>createFileAuditArchive({root,repository,readSession:()=>session,auditLimit:limit});
 assert.ok(file().save(1001).ok);
 assert.deepEqual(file().confirm(1001,first),{ok:true,replayed:true,revision:1});
 assert.deepEqual(file().confirm(1001,last),{ok:true,replayed:true,revision:1001});
 assert.equal(state.revision,1001);assert.equal(held,false);
});
test('可信設定上限驗證及本機分區儲存器相容性',t=>{
 for(const n of [0,1.5,MAX_AUDIT_LIMIT+1,'1001']){
  assert.throws(()=>createPermissionStore({auditLimit:n}),/audit-limit-invalid/);
  assert.throws(()=>encodePermissionState(fixture().state,n),/audit-limit-invalid/);
 }
 const root=mkdtempSync(join(tmpdir(),'wp-expanded-repo-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const repo=createFilePermissionRepository(root,{auditLimit:limit}),state=createInitialPermissionState(syntheticDirectory(2,'expanded'));
 assert.ok(repo.tryLock());try{repo.initialize(state);}finally{repo.releaseLock();}
 const store=createPartitionedPermissionStore({...repo,readSession:()=>session,now,auditLimit:limit});
 assert.ok(store.saveMembership(request(state)).ok);assert.equal(store.readCompany('jie').revision,1);
});
