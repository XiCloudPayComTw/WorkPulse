import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePermission,roleCatalog,permissionCatalog,reservedCapabilities} from '../candidates/permissions/policy.mjs';
const identity={kind:'google-account',verified:true,principalId:'u1'};
const member=(overrides={})=>({companyId:'jie',principalId:'u1',employeeId:'e1',active:true,roles:[],grants:[],...overrides});
const other=member({principalId:'u2',employeeId:'e2'});
const dian=member({companyId:'dian',employeeId:'d1',roles:['dispatch-editor']});
const check=(memberships,capability,targetEmployeeId=null,companyId='jie',who=identity)=>evaluatePermission({identity:who,memberships,request:{companyId,capability,targetEmployeeId}});
test('角色聯集允許同一員工同時會計與美工，不推導管理權',()=>{
 const rows=[member({roles:['accountant','artwork-editor']})];
 for(const key of ['attendance.read.all','report.read','accounting.calculate','artwork.read','artwork.write'])assert.ok(check(rows,key).allowed,key);
 for(const key of ['journal.read.all','permission.write','backup.write','attendance.export.all','salary.persist'])assert.equal(check(rows,key).allowed,false,key);
});
test('同一個人可有兩公司獨立成員資格',()=>{
 const rows=[member({roles:['artwork-editor']}),dian];
 assert.ok(check(rows,'artwork.write').allowed);
 assert.ok(check(rows,'dispatch.write',null,'dian').allowed);
 assert.equal(check(rows,'artwork.write',null,'dian').allowed,false);
 assert.equal(check([rows[0]],'dispatch.write',null,'dian').allowed,false);
});
test('預設拒絕與停用、撤除角色即失效',()=>{
 assert.equal(check([member()],'artwork.read').allowed,false);
 assert.equal(check([member({active:false,roles:['artwork-editor']})],'artwork.write').allowed,false);
 assert.ok(check([member({roles:['artwork-editor']})],'artwork.write').allowed);
 assert.equal(check([member({roles:['artwork-viewer']})],'artwork.write').allowed,false);
});
test('共用碼、未驗證及額外冒充欄位一律拒絕',()=>{
 const rows=[member({roles:['artwork-editor']})];
 for(const who of [{...identity,kind:'shared-code'},{...identity,verified:false},{...identity,owner:true},{...identity,principalId:'u2'},null])assert.equal(check(rows,'artwork.write',null,'jie',who).allowed,false);
});
test('本人日誌及出勤不允許操作其他員工',()=>{
 const rows=[member({roles:['staff']}),other];
 for(const key of ['journal.read.self','journal.write.self','attendance.read.self','attendance.write.self']){
  assert.ok(check(rows,key,'e1').allowed);
  assert.equal(check(rows,key,'e2').allowed,false);
  assert.equal(check(rows,key).allowed,false);
 }
});
test('營運主管可讀公司範圍，寫入必須指定本公司在職員工',()=>{
 const rows=[member({roles:['operations-manager']}),other,dian,member({principalId:'u3',employeeId:'e3',active:false})];
 assert.ok(check(rows,'journal.read.all').allowed);
 assert.ok(check(rows,'journal.read.all','e3').allowed);
 assert.ok(check(rows,'journal.write.all','e2').allowed);
 for(const target of [null,'d1','e3','unknown'])assert.equal(check(rows,'journal.write.all',target).allowed,false);
 assert.equal(check(rows,'backup.write').allowed,false);
});
test('寫入權限須具備同範圍瀏覽能力，不自動升級',()=>{
 assert.equal(check([member({grants:['artwork.write']})],'artwork.write').reason,'grant-dependency');
 assert.ok(check([member({roles:['artwork-viewer'],grants:['artwork.write']})],'artwork.write').allowed);
 assert.equal(check([member({roles:['staff'],grants:['journal.write.all']})],'journal.write.all','e1').allowed,false);
});
test('Excel 匯出需獨立直接授權與相應讀取能力',()=>{
 const base=member({roles:['accountant']});
 assert.equal(check([base],'attendance.export.all').allowed,false);
 assert.ok(check([{...base,grants:['attendance.export.all']}],'attendance.export.all').allowed);
 assert.equal(check([member({grants:['attendance.export.all']})],'attendance.export.all').reason,'grant-dependency');
 assert.ok(check([member({roles:['staff'],grants:['attendance.export.self']}),other],'attendance.export.self','e1').allowed);
 assert.equal(check([member({roles:['staff'],grants:['attendance.export.self']}),other],'attendance.export.self','e2').allowed,false);
});
test('保留的高風險能力不能透過角色或直接授權開放',()=>{
 for(const key of reservedCapabilities){
  assert.equal(check([member({roles:['operations-manager']})],key).reason,'owner-only-reserved');
  assert.equal(check([member({grants:['artwork.read',key]})],'artwork.read').allowed,false);
 }
});
test('未知、跨公司、重複及畸形設定預設拒絕',()=>{
 for(const rows of [[member({roles:['unknown']})],[member({roles:['dispatch-editor']})],[member({grants:['dispatch.read']})],[member({roles:['artwork-viewer','artwork-viewer']})],[member({active:'true'})],[member({roles:Array(1)})],[member({roles:['artwork-viewer'],unexpected:true})],[member({roles:['artwork-viewer']}),member()],[member({roles:['artwork-viewer']}),member({principalId:'u2'})]])assert.equal(check(rows,'artwork.read').allowed,false);
 assert.equal(check([member({roles:['artwork-viewer']})],'artwork.read',null,'unknown').allowed,false);
 assert.equal(check([member({roles:['artwork-viewer']})],'artwork.read','e1').allowed,false);
});
test('角色目錄的能力均存在、讀寫依賴完整且不含匯出',()=>{
 for(const role of roleCatalog){
  const keys=new Set(role.keys);
  for(const key of keys){
   const p=permissionCatalog.find(x=>x.companyId===role.companyId&&x.key===key);
   assert.ok(p);assert.equal(p.explicitOnly,false);if(p.requires)assert.ok(keys.has(p.requires));
  }
 }
});
test('不修改輸入且不保留上一個請求的權限',()=>{
 const row=member({roles:['artwork-editor']}),before=JSON.stringify(row);
 assert.ok(check([row],'artwork.write').allowed);assert.equal(JSON.stringify(row),before);
 assert.equal(check([],'artwork.write').allowed,false);
});
