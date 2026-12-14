import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFileAuditArchive} from '../candidates/permissions/audit-archive-file.mjs';
import {createFilePermissionRepository} from '../candidates/permissions/partition-file-repository.mjs';
import {createPartitionedPermissionStore} from '../candidates/permissions/partition-storage.mjs';
import {createInitialPermissionState} from '../candidates/permissions/store.mjs';
import {syntheticDirectory} from '../scripts/performance/permission-capacity.mjs';
const owner={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'};
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'wp-archive-file-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const data=join(root,'state'),archives=join(root,'archives');mkdirSync(data);mkdirSync(archives);
 const repo=()=>createFilePermissionRepository(data),initial=repo(),state=createInitialPermissionState(syntheticDirectory(2,'expanded'));
 assert.ok(initial.tryLock());try{initial.initialize(state);}finally{initial.releaseLock();}
 const store=createPartitionedPermissionStore({...repo(),readSession:()=>owner,now:()=> '2026-12-14T00:00:00.000Z'});
 const requests=state.directory.memberships.map((m,i)=>({companyId:m.companyId,employeeId:m.employeeId,expectedRevision:i,requestId:'archive-file-0001',active:!m.active,roles:m.roles,grants:m.grants}));
 for(const req of requests)assert.ok(store.saveMembership(req).ok);
 const archive=extra=>createFileAuditArchive({root:archives,repository:repo(),readSession:()=>owner,...extra});
 return {data,archives,repo,store,requests,archive,current:()=>readFileSync(join(data,'current'),'utf8')};
}
test('保存後重開核對原請求及公司隔離，現行資料與版本不變',t=>{
 const h=fixture(t),pointer=h.current();assert.deepEqual(h.archive().save(2),{ok:true,throughRevision:2,reused:false});
 assert.deepEqual(h.archive().save(2),{ok:true,throughRevision:2,reused:true});
 for(let i=0;i<2;i++)assert.deepEqual(h.archive().confirm(2,h.requests[i]),{ok:true,replayed:true,revision:i+1});
 assert.equal(h.archive().confirm(2,{...h.requests[0],active:true}).reason,'request-reused');assert.equal(h.current(),pointer);assert.equal(h.store.readCompany('jie').revision,2);
});
test('保存範圍外與非持有者不回報已提交，也不執行新寫入',t=>{
 const h=fixture(t),pointer=h.current();assert.ok(h.archive().save(1).ok);
 assert.equal(h.archive().confirm(1,h.requests[1]).reason,'archive-range-not-found');
 assert.equal(h.archive().confirm(1,{...h.requests[0],requestId:'archive-new-0001'}).reason,'archive-range-not-found');
 assert.equal(h.archive({readSession:()=>({...owner,activeEmail:'u0001@example.test'})}).confirm(1,h.requests[0]).reason,'owner-required');assert.equal(h.current(),pointer);
});
test('發布前中斷不發布暫存，發布後回應遺失可重開核對',t=>{
 const h=fixture(t);assert.equal(h.archive({beforePublish:()=>{throw Error('interrupted');}}).save(1).reason,'archive-result-unknown');
 assert.equal(h.archive().confirm(1,h.requests[0]).reason,'archive-unavailable-or-invalid');
 assert.equal(h.archive({afterPublish:()=>{throw Error('lost');}}).save(1).reason,'archive-result-unknown');
 assert.ok(h.archive().save(1).reused);assert.ok(h.archive().confirm(1,h.requests[0]).replayed);
 assert.equal(readdirSync(h.archives).filter(x=>x==='archive-0001').length,1);
});
test('損毀保存包拒絕讀取與覆寫，現行指標保持不變',t=>{
 const h=fixture(t),pointer=h.current();assert.ok(h.archive().save(2).ok);
 const file=join(h.archives,'archive-0002','audit-000.json');writeFileSync(file,'broken');
 assert.equal(h.archive().confirm(2,h.requests[0]).reason,'archive-unavailable-or-invalid');assert.equal(h.archive().save(2).reason,'archive-result-unknown');assert.equal(readFileSync(file,'utf8'),'broken');assert.equal(h.current(),pointer);
});
test('共享鎖競爭及不合法保存範圍拒絕操作',t=>{
 const h=fixture(t),r=h.repo();assert.ok(r.tryLock());try{assert.equal(h.archive().save(1).reason,'lock-busy');assert.equal(h.archive().confirm(1,h.requests[0]).reason,'lock-busy');}finally{r.releaseLock();}
 assert.equal(h.archive().save(3).reason,'request-invalid');assert.equal(h.archive().save(-1).reason,'request-invalid');assert.equal(readdirSync(h.archives).length,0);
});
