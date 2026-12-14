import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuditArchive,openAuditArchive} from '../candidates/permissions/audit-archive.mjs';
import {createInitialPermissionState,createPermissionStore} from '../candidates/permissions/store.mjs';
import {syntheticDirectory} from '../scripts/performance/permission-capacity.mjs';
const session={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'};
function fixture(n=8){
 let state=createInitialPermissionState(syntheticDirectory(2,'expanded'));
 const store=createPermissionStore({readSession:()=>session,readState:()=>state,compareAndSwap:(rev,next)=>{assert.equal(rev,state.revision);state=next;return true;},now:()=> '2026-12-14T00:00:00.000Z'});
 for(let i=0;i<n;i++){
  const m=state.directory.memberships[i%2];
  const req={companyId:m.companyId,employeeId:m.employeeId,expectedRevision:i,requestId:'archive-request-'+String(Math.floor(i/2)).padStart(4,'0'),active:!m.active,roles:m.roles,grants:m.grants};
  assert.ok(store.saveMembership(req).ok);
 }
 return state;
}
test('保存前綴不改動現行快照，索引依公司區分相同請求識別碼',()=>{
 const state=fixture(),before=JSON.stringify(state),archive=createAuditArchive(state,4);
 const reader=openAuditArchive(archive,state);
 assert.equal(reader.throughRevision,4);assert.equal(reader.count,4);
 assert.deepEqual(reader.lookup('jie','archive-request-0000'),{revision:1});
 assert.deepEqual(reader.lookup('dian','archive-request-0000'),{revision:2});
 assert.equal(reader.lookup('jie','archive-request-0002'),null);
 assert.equal(JSON.stringify(state),before);
});
test('現行版本更新後仍可核對已保存前綴，不能把較新請求視為未提交',()=>{
 const archive=createAuditArchive(fixture(4),4),current=fixture(8),reader=openAuditArchive(archive,current);
 assert.deepEqual(reader.lookup('dian','archive-request-0001'),{revision:4});
 assert.equal(reader.lookup('dian','archive-request-0003'),null);
 assert.throws(()=>openAuditArchive(archive,fixture(2)),/archive-invalid/);
});
test('缺少資料、修改索引或稽核內容、修改清單一律拒絕',()=>{
 const state=fixture(),archive=createAuditArchive(state,8);
 for(const change of [a=>a.parts.pop(),a=>a.indexParts.pop(),a=>a.parts[0]+=' ',a=>a.indexParts[0]=a.indexParts[0].replace('0000','9999'),a=>a.manifest+=' ']){
  const bad=structuredClone(archive);change(bad);assert.throws(()=>openAuditArchive(bad,state),/archive-invalid/);
 }
 const changed=structuredClone(state);changed.audit[0].at='2026-12-14T01:00:00.000Z';
 assert.throws(()=>openAuditArchive(archive,changed),/archive-invalid/);
});
test('空保存範圍及容量界線；分段均符合指定上限',()=>{
 const state=fixture(40),empty=createAuditArchive(state,0);
 assert.equal(openAuditArchive(empty,state).count,0);
 const archive=createAuditArchive(state,40,4000);
 assert.ok(archive.parts.length>1);
 assert.ok([archive.manifest,...archive.parts,...archive.indexParts].every(s=>s.length<=4000));
 assert.equal(openAuditArchive(archive,state,4000).count,40);
 assert.throws(()=>createAuditArchive(state,41),/archive-invalid/);
 assert.throws(()=>createAuditArchive(state,40,256),/archive-capacity/);
});
