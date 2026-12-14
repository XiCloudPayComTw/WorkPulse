import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialPermissionState,encodePermissionState} from '../candidates/permissions/store.mjs';
import {encodePartitions,decodePartitions} from '../candidates/permissions/partition-codec.mjs';
import {createPartitionedPermissionStore} from '../candidates/permissions/partition-storage.mjs';
import {syntheticDirectory} from '../scripts/performance/permission-capacity.mjs';
const owner={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'};
function fixture(){
 const state=createInitialPermissionState(syntheticDirectory(500,'expanded'));let bundle=encodePartitions(state),held=false,writes=0;
 const adapters={tryLock:()=>{if(held)return false;held=true;return true;},releaseLock:()=>{held=false;},readBundle:()=>structuredClone(bundle),replaceBundle:next=>{assert.ok(held);bundle=structuredClone(next);writes++;return true;},readSession:()=>owner,now:()=> '2026-12-14T00:00:00.000Z'};
 const m=state.directory.memberships[0],request={companyId:m.companyId,employeeId:m.employeeId,expectedRevision:0,requestId:'partition-000001',active:!m.active,roles:m.roles,grants:m.grants};
 return {state,request,adapters,read:()=>structuredClone(bundle),writes:()=>writes,store:extra=>createPartitionedPermissionStore({...adapters,...extra}),corrupt:()=>{bundle.parts.pop();}};
}
test('500 人合成名冊超過單格上限仍可分區保存，完整稽核及另一公司保持一致',()=>{
 const h=fixture();assert.ok(encodePermissionState(h.state).length>40000);const s=h.store(),dian=s.readCompany('dian');assert.equal(s.readCompany('jie').memberships.length,250);
 assert.ok(s.saveMembership(h.request).ok);const after=decodePartitions(h.read());assert.equal(after.revision,1);assert.equal(after.audit.length,1);assert.deepEqual(s.readCompany('dian').memberships,dian.memberships);assert.equal(s.readCompany('dian').audit.length,0);assert.equal(h.writes(),1);
});
test('替換後回應遺失以原請求核對，不重複提交；衝突仍拒絕',()=>{
 const h=fixture(),s=h.store({replaceBundle:next=>{h.adapters.replaceBundle(next);throw Error('lost');}});assert.equal(s.saveMembership(h.request).reason,'commit-unknown');assert.deepEqual(h.store().saveMembership(h.request),{ok:true,replayed:true,revision:1});assert.equal(h.store().saveMembership({...h.request,requestId:'partition-000002'}).reason,'revision-conflict');assert.equal(h.writes(),1);
});
test('損毀分區、鎖競爭及非持有者拒絕操作，不寫入',()=>{
 const h=fixture();assert.equal(h.store({readSession:()=>({...owner,activeEmail:'u0001@example.test'})}).saveMembership(h.request).reason,'owner-required');assert.ok(h.adapters.tryLock());try{assert.equal(h.store().saveMembership(h.request).reason,'lock-busy');}finally{h.adapters.releaseLock();}h.corrupt();assert.equal(h.store().readCompany('jie').reason,'store-unavailable-or-invalid');assert.equal(h.store().saveMembership(h.request).reason,'store-unavailable-or-invalid');assert.equal(h.writes(),0);
});
