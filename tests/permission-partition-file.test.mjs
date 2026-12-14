import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFilePermissionRepository} from '../candidates/permissions/partition-file-repository.mjs';
import {createPartitionedPermissionStore} from '../candidates/permissions/partition-storage.mjs';
import {createInitialPermissionState} from '../candidates/permissions/store.mjs';
import {syntheticDirectory} from '../scripts/performance/permission-capacity.mjs';
const session={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'};
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'wp-partition-file-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const state=createInitialPermissionState(syntheticDirectory(500,'expanded')),repo=createFilePermissionRepository(root);
 assert.ok(repo.tryLock());try{assert.ok(repo.initialize(state));}finally{repo.releaseLock();}
 const m=state.directory.memberships[0],request={companyId:m.companyId,employeeId:m.employeeId,expectedRevision:0,requestId:'partition-file-0001',active:!m.active,roles:m.roles,grants:m.grants};
 const store=options=>createPartitionedPermissionStore({...createFilePermissionRepository(root,options),readSession:()=>session,now:()=> '2026-12-14T00:00:00.000Z'});
 const current=()=>readFileSync(join(root,'current'),'utf8');
 return {root,state,repo,request,store,current};
}
test('500 人名冊分區持久化，重建儲存器後讀回版本及另一公司',t=>{
 const h=fixture(t),old=h.current(),oldManifest=readFileSync(join(h.root,old,'manifest.json'),'utf8'),dian=h.store().readCompany('dian');
 assert.ok(h.store().saveMembership(h.request).ok);assert.notEqual(h.current(),old);
 const reopened=h.store(),j=reopened.readCompany('jie');assert.equal(j.revision,1);assert.equal(j.audit.length,1);assert.equal(j.memberships[0].active,false);assert.deepEqual(reopened.readCompany('dian').memberships,dian.memberships);
 assert.equal(readFileSync(join(h.root,old,'manifest.json'),'utf8'),oldManifest);
});
test('發布前中斷保留原版本，未發布世代不會被讀取',t=>{
 const h=fixture(t),old=h.current();assert.equal(h.store({beforePublish:()=>{throw Error('interrupted');}}).saveMembership(h.request).reason,'commit-unknown');
 assert.equal(h.current(),old);assert.equal(h.store().readCompany('jie').revision,0);assert.equal(readdirSync(h.root).filter(x=>x.startsWith('generation-')).length,2);
 assert.ok(h.store().saveMembership(h.request).ok);assert.equal(h.store().readCompany('jie').audit.length,1);
});
test('發布後回應遺失，重新開啟以原請求核對且不重複產生世代',t=>{
 const h=fixture(t);assert.equal(h.store({afterPublish:()=>{throw Error('lost');}}).saveMembership(h.request).reason,'commit-unknown');const generation=h.current();
 assert.deepEqual(h.store().saveMembership(h.request),{ok:true,replayed:true,revision:1});assert.equal(h.current(),generation);assert.equal(readdirSync(h.root).filter(x=>x.startsWith('generation-')).length,2);
});
test('共享鎖競爭及未持鎖操作拒絕，不能覆寫原版本',t=>{
 const h=fixture(t),old=h.current();assert.throws(()=>h.repo.readBundle(),/lock-required/);assert.ok(h.repo.tryLock());try{assert.equal(h.store().saveMembership(h.request).reason,'lock-busy');assert.throws(()=>h.repo.initialize(h.state),/repository-not-empty/);}finally{h.repo.releaseLock();}assert.equal(h.current(),old);
});
test('現行分區損毀不自動回退或覆寫，保留原始檔案',t=>{
 const h=fixture(t);assert.ok(h.store().saveMembership(h.request).ok);const name=h.current(),file=join(h.root,name,'part-000.json');writeFileSync(file,'broken');
 assert.equal(h.store().readCompany('jie').reason,'store-unavailable-or-invalid');assert.equal(h.store().saveMembership({...h.request,expectedRevision:1,requestId:'partition-file-0002'}).reason,'store-unavailable-or-invalid');assert.equal(h.current(),name);assert.equal(readFileSync(file,'utf8'),'broken');
});
test('非法世代索引拒絕讀取，不掃描其他世代作自動復原',t=>{
 const h=fixture(t);writeFileSync(join(h.root,'current'),'../other');assert.equal(h.store().readCompany('jie').reason,'store-unavailable-or-invalid');assert.equal(h.current(),'../other');
});

function inspect(h){assert.ok(h.repo.tryLock());try{return h.repo.inspectHistory();}finally{h.repo.releaseLock();}}
test('唯讀歷史預檢列出舊版、未發布世代及現行版本，不改動資料',t=>{
 const h=fixture(t),old=h.current();
 assert.equal(h.store({beforePublish:()=>{throw Error('interrupted');}}).saveMembership(h.request).reason,'commit-unknown');
 assert.ok(h.store().saveMembership(h.request).ok);
 const current=h.current(),before=readdirSync(h.root).sort();const report=inspect(h);
 assert.equal(report.currentStatus,'valid');assert.equal(report.currentRevision,1);assert.equal(report.generationCount,3);assert.equal(report.automaticRestore,false);
 assert.equal(report.rows.find(x=>x.generation===old).relation,'older-audit-prefix');assert.equal(report.rows.find(x=>x.generation===current).relation,'current');assert.equal(report.rows.filter(x=>x.relation==='staged-unpublished').length,1);
 assert.equal(h.current(),current);assert.deepEqual(readdirSync(h.root).sort(),before);assert.equal(h.store().readCompany('jie').audit.length,1);
});
test('現行世代損毀時只列出歷史狀態，不推薦或啟用舊權限',t=>{
 const h=fixture(t),old=h.current();assert.ok(h.store().saveMembership(h.request).ok);const current=h.current();writeFileSync(join(h.root,current,'part-000.json'),'broken');
 const report=inspect(h);assert.equal(report.currentStatus,'invalid');assert.equal(report.currentRevision,null);assert.equal(report.rows.find(x=>x.generation===old).relation,'unverified');assert.equal(report.rows.find(x=>x.current).valid,false);assert.equal(h.current(),current);assert.equal(h.store().readCompany('jie').ok,false);
});
test('同版本但不同稽核的未發布候選不可當成現行，報告不輸出身分及權限內容',t=>{
 const h=fixture(t);assert.equal(h.store({beforePublish:()=>{throw Error('interrupted');}}).saveMembership({...h.request,requestId:'partition-file-0002'}).reason,'commit-unknown');assert.ok(h.store().saveMembership(h.request).ok);
 const report=inspect(h);assert.equal(report.rows.filter(x=>x.staged&&x.revision===1).length,1);assert.equal(report.rows.filter(x=>x.current).length,1);assert.doesNotMatch(JSON.stringify(report),/example\.test|artwork-editor|partition-file-0002/);
});
test('預檢須持鎖，非法現行索引不自動修復',t=>{
 const h=fixture(t);assert.throws(()=>h.repo.inspectHistory(),/lock-required/);writeFileSync(join(h.root,'current'),'../other');
 const report=inspect(h);assert.equal(report.currentStatus,'invalid');assert.equal(report.currentGeneration,null);assert.equal(report.rows.length,1);assert.equal(report.rows[0].relation,'unverified');assert.equal(h.current(),'../other');
});
