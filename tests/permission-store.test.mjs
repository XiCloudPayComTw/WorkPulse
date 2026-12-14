import test from 'node:test';
import assert from 'node:assert/strict';
import {createInitialPermissionState,encodePermissionState,decodePermissionState,createPermissionStore} from '../candidates/permissions/store.mjs';
import {createPermissionAuthorizer} from '../candidates/permissions/binding.mjs';
const owner={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'};
const fixture=()=>({companies:[{companyId:'jie',ownerEmail:'owner@example.test',allowedDomain:'example.test'},{companyId:'dian',ownerEmail:'other@example.test',allowedDomain:'example.test'}],accounts:[{principalId:'p1',email:'a@example.test',active:true}],roster:[{companyId:'jie',employeeId:'e1',active:true},{companyId:'dian',employeeId:'d1',active:true}],memberships:[{companyId:'jie',principalId:'p1',employeeId:'e1',active:true,roles:['artwork-viewer'],grants:[]},{companyId:'dian',principalId:'p1',employeeId:'d1',active:true,roles:['dispatch-editor'],grants:[]}]});
const req=(overrides={})=>({companyId:'jie',employeeId:'e1',expectedRevision:0,requestId:'request-000001',active:true,roles:['artwork-editor'],grants:[],...overrides});
function harness(who=owner){
 let text=encodePermissionState(createInitialPermissionState(fixture())),writes=0;
 const read=()=>decodePermissionState(text),cas=(rev,next)=>{if(read().revision!==rev)return false;text=encodePermissionState(next);writes++;return true;};
 const store=(overrides={})=>createPermissionStore({readSession:()=>who,readState:read,compareAndSwap:cas,now:()=> '2026-12-14T00:00:00.000Z',...overrides});
 return {read,cas,store,writes:()=>writes};
}
test('目錄 JSON 往返且完整驗證角色，拒絕破損版本',()=>{
 const initial=createInitialPermissionState(fixture());assert.deepEqual(decodePermissionState(encodePermissionState(initial)),initial);
 const bad=fixture();bad.memberships[0].grants=['permission.write'];assert.throws(()=>createInitialPermissionState(bad));
 assert.throws(()=>decodePermissionState(JSON.stringify({...initial,revision:1})),/state-invalid/);
});
test('持有者只讀自己公司，回傳資料不影響已儲存目錄',()=>{
 const h=harness(),s=h.store(),r=s.readCompany('jie');assert.ok(r.ok);assert.equal(r.memberships.length,1);r.memberships[0].roles.push('staff');assert.deepEqual(h.read().directory.memberships[0].roles,['artwork-viewer']);assert.equal(s.readCompany('dian').reason,'owner-required');
});
test('保存角色與稽核原子提交且不修改帳號名冊或另一公司',()=>{
 const h=harness(),before=h.read(),r=h.store().saveMembership(req());assert.deepEqual(r,{ok:true,replayed:false,revision:1});const after=h.read();
 assert.deepEqual(after.directory.accounts,before.directory.accounts);assert.deepEqual(after.directory.roster,before.directory.roster);assert.deepEqual(after.directory.memberships[1],before.directory.memberships[1]);
 assert.deepEqual(after.audit[0].before.roles,['artwork-viewer']);assert.deepEqual(after.audit[0].after.roles,['artwork-editor']);assert.equal(after.audit[0].actor,owner.activeEmail);
});
test('一般員工與錯誤執行身分不可修改，亦不可跨公司',()=>{
 for(const who of [{...owner,activeEmail:'a@example.test'},{...owner,effectiveEmail:'a@example.test'},{...owner,verified:true}]){const h=harness(who);assert.equal(h.store().saveMembership(req()).reason,'owner-required');assert.equal(h.writes(),0);}
 const h=harness();assert.equal(h.store().saveMembership(req({companyId:'dian',employeeId:'d1',roles:[]})).reason,'owner-required');
});
test('舊版本及原子 CAS 衝突拒絕，不自動覆寫',()=>{
 const h=harness();assert.ok(h.store().saveMembership(req()).ok);assert.equal(h.store().saveMembership(req({requestId:'request-000002'})).reason,'revision-conflict');
 const h2=harness();assert.equal(h2.store({compareAndSwap:()=>false}).saveMembership(req()).reason,'revision-conflict');assert.equal(h2.writes(),0);
});
test('相同請求重送只回傳原版本，不追加稽核；不同內容拒絕',()=>{
 const h=harness(),s=h.store();const first=req({roles:['staff','artwork-editor']});assert.ok(s.saveMembership(first).ok);assert.deepEqual(s.saveMembership({...first,roles:['artwork-editor','staff']}),{ok:true,replayed:true,revision:1});assert.equal(s.saveMembership({...first,active:false}).reason,'request-reused');assert.equal(s.saveMembership({...first,expectedRevision:1}).reason,'request-reused');assert.equal(h.writes(),1);
});
test('提交後回應遺失，重送可核對已提交版本',()=>{
 const h=harness(),s=h.store({compareAndSwap:(rev,next)=>{h.cas(rev,next);throw Error('lost response');}});assert.equal(s.saveMembership(req()).reason,'commit-unknown');assert.deepEqual(h.store().saveMembership(req()),{ok:true,replayed:true,revision:1});assert.equal(h.writes(),1);
});
test('禁止未知、跨公司及保留能力，讀寫依賴不可繞過',()=>{
 for(const change of [{roles:['dispatch-editor']},{grants:['permission.write']},{roles:[],grants:['artwork.write']}]){const h=harness();assert.equal(h.store().saveMembership(req(change)).reason,'policy-invalid');assert.equal(h.writes(),0);}
});
test('無法藉由儲存修改公司、帳號、綁定或新增成員',()=>{
 const h=harness(),s=h.store();for(const extra of [{principalId:'p2'},{email:'a@example.test'},{ownerEmail:'a@example.test'}])assert.equal(s.saveMembership({...req(),...extra}).reason,'request-invalid');assert.equal(s.saveMembership(req({employeeId:'d1'})).reason,'membership-missing');assert.equal(h.writes(),0);
});
test('停用後下一次授權即拒絕，另一公司仍維持原授權',()=>{
 const h=harness(),auth=createPermissionAuthorizer({readSession:()=>({activeEmail:'a@example.test',effectiveEmail:'owner@example.test'}),readDirectory:()=>h.read().directory});assert.ok(auth({companyId:'jie',capability:'artwork.read',targetEmployeeId:null}).allowed);assert.ok(h.store().saveMembership(req({active:false})).ok);assert.equal(auth({companyId:'jie',capability:'artwork.read',targetEmployeeId:null}).allowed,false);
 const dian=createPermissionAuthorizer({readSession:()=>({activeEmail:'a@example.test',effectiveEmail:'other@example.test'}),readDirectory:()=>h.read().directory});assert.ok(dian({companyId:'dian',capability:'dispatch.write',targetEmployeeId:null}).allowed);
});
test('損毀儲存、無效時鐘、無變更皆不寫入',()=>{
 const h=harness();assert.equal(h.store({readState:()=>({...h.read(),revision:1})}).saveMembership(req()).reason,'store-unavailable-or-invalid');assert.equal(h.store({now:()=> 'bad'}).saveMembership(req()).reason,'clock-invalid');assert.equal(h.store().saveMembership(req({roles:['artwork-viewer']})).reason,'no-change');assert.equal(h.writes(),0);
});
