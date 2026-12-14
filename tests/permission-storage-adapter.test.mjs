import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,renameSync,openSync,closeSync,unlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLockedPermissionStore} from '../candidates/permissions/storage-adapter.mjs';
import {createInitialPermissionState,encodePermissionState,decodePermissionState} from '../candidates/permissions/store.mjs';
const initial=()=>encodePermissionState(createInitialPermissionState({companies:[{companyId:'jie',ownerEmail:'owner@example.test',allowedDomain:'example.test'}],accounts:[{principalId:'p1',email:'a@example.test',active:true}],roster:[{companyId:'jie',employeeId:'e1',active:true}],memberships:[{companyId:'jie',principalId:'p1',employeeId:'e1',active:true,roles:['artwork-viewer'],grants:[]}]}));
const request={companyId:'jie',employeeId:'e1',expectedRevision:0,requestId:'request-000001',active:true,roles:['artwork-editor'],grants:[]};
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'wp-permission-adapter-')),file=join(dir,'state.json'),lock=join(dir,'lock');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));writeFileSync(file,initial());
 const read=()=>readFileSync(file,'utf8');let writes=0;
 function adapters(){let fd;return {tryLock(){try{fd=openSync(lock,'wx');return true;}catch(e){if(e.code==='EEXIST')return false;throw e;}},releaseLock(){closeSync(fd);unlinkSync(lock);},readText:read,replaceText(text){writeFileSync(file+'.next',text);renameSync(file+'.next',file);writes++;return true;},readSession:()=>({activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'}),now:()=> '2026-12-14T00:00:00.000Z'};}
 return {adapters,read,writes:()=>writes,corrupt:()=>writeFileSync(file,'broken'),store:extra=>createLockedPermissionStore({...adapters(),...extra})};
}
test('本機快照持久化，重建適配器仍可讀取版本與稽核',t=>{const h=fixture(t);assert.ok(h.store().saveMembership(request).ok);const r=h.store().readCompany('jie');assert.equal(r.revision,1);assert.equal(r.audit.length,1);assert.deepEqual(r.memberships[0].roles,['artwork-editor']);});
test('共享鎖競爭拒絕操作且不寫入，釋放後可儲存',t=>{const h=fixture(t),a=h.adapters();assert.ok(a.tryLock());try{assert.equal(h.store().saveMembership(request).reason,'lock-busy');assert.equal(h.store().readCompany('jie').reason,'lock-busy');assert.equal(h.writes(),0);}finally{a.releaseLock();}assert.ok(h.store().saveMembership(request).ok);});
test('在鎖內核對最新版本及持有者，舊草稿不可覆寫',t=>{const h=fixture(t);assert.ok(h.store().saveMembership(request).ok);assert.equal(h.store().saveMembership({...request,requestId:'request-000002'}).reason,'revision-conflict');assert.equal(h.store({readSession:()=>({activeEmail:'a@example.test',effectiveEmail:'owner@example.test'})}).saveMembership(request).reason,'owner-required');assert.equal(h.writes(),1);});
test('替換完成但回應遺失，重開後以原請求核對',t=>{const h=fixture(t),a=h.adapters();const s=h.store({replaceText:text=>{a.replaceText(text);throw Error('lost');}});assert.equal(s.saveMembership(request).reason,'commit-unknown');assert.deepEqual(h.store().saveMembership(request),{ok:true,replayed:true,revision:1});assert.equal(h.writes(),1);});
test('容量超限與破損快照均拒絕寫入',t=>{const h=fixture(t),before=h.read();assert.deepEqual(h.store({maxChars:before.length}).saveMembership(request),{ok:false,reason:'snapshot-capacity'});assert.equal(h.read(),before);h.corrupt();assert.equal(h.store().saveMembership(request).reason,'store-unavailable-or-invalid');assert.equal(h.writes(),0);});
test('替換回報成功但讀回未更新，不可回報已提交',t=>{const h=fixture(t);assert.equal(h.store({replaceText:()=>true}).saveMembership(request).reason,'commit-unknown');assert.equal(decodePermissionState(h.read()).revision,0);assert.ok(h.store().saveMembership(request).ok);});
test('釋放鎖異常保守回報未知，不掩蓋已提交事實',t=>{const h=fixture(t),a=h.adapters();const s=createLockedPermissionStore({...a,releaseLock(){a.releaseLock();throw Error('release');}});assert.equal(s.saveMembership(request).reason,'commit-unknown');assert.ok(h.store().saveMembership(request).replayed);assert.equal(h.writes(),1);});

test('容量預檢接受恰好上限，少一個文字單位則不寫入，既有請求仍可核對',t=>{
 const sample=fixture(t);assert.ok(sample.store().saveMembership(request).ok);const exact=sample.read().length;
 const h=fixture(t),before=h.read();assert.deepEqual(h.store({maxChars:exact-1}).saveMembership(request),{ok:false,reason:'snapshot-capacity'});assert.equal(h.read(),before);assert.equal(h.writes(),0);
 const s=h.store({maxChars:exact});assert.ok(s.saveMembership(request).ok);assert.equal(h.read().length,exact);assert.ok(s.saveMembership(request).replayed);assert.equal(h.writes(),1);
});
test('容量預檢不取代持有者、政策或版本檢查',t=>{
 const h=fixture(t),maxChars=h.read().length;
 assert.equal(h.store({maxChars,readSession:()=>({activeEmail:'a@example.test',effectiveEmail:'owner@example.test'})}).saveMembership(request).reason,'owner-required');
 assert.equal(h.store({maxChars}).saveMembership({...request,roles:['unknown']}).reason,'policy-invalid');
 assert.equal(h.store({maxChars}).saveMembership({...request,expectedRevision:1}).reason,'revision-conflict');assert.equal(h.writes(),0);
});
test('呼叫替換介面後即使回傳容量文字也不宣稱確定未提交',t=>{
 const h=fixture(t),a=h.adapters();const s=h.store({replaceText:text=>{a.replaceText(text);return 'snapshot-capacity';}});
 assert.equal(s.saveMembership(request).reason,'commit-unknown');assert.ok(h.store().saveMembership(request).replayed);assert.equal(h.writes(),1);
});
