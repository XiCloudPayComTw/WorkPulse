import test from 'node:test';
import assert from 'node:assert/strict';
import {createPermissionAuthorizer} from '../candidates/permissions/binding.mjs';
const session={activeEmail:'a@example.test',effectiveEmail:'owner@example.test'};
const fixture=()=>({companies:[{companyId:'jie',ownerEmail:'owner@example.test',allowedDomain:'example.test'},{companyId:'dian',ownerEmail:'owner@example.test',allowedDomain:'example.test'}],accounts:[{principalId:'p1',email:'a@example.test',active:true},{principalId:'p2',email:'b@example.test',active:true}],roster:[{companyId:'jie',employeeId:'e1',active:true},{companyId:'jie',employeeId:'e2',active:true},{companyId:'dian',employeeId:'d1',active:true}],memberships:[{companyId:'jie',principalId:'p1',employeeId:'e1',active:true,roles:['staff','accountant','artwork-editor'],grants:[]},{companyId:'jie',principalId:'p2',employeeId:'e2',active:true,roles:['staff'],grants:[]},{companyId:'dian',principalId:'p1',employeeId:'d1',active:true,roles:['dispatch-editor'],grants:[]}]});
const auth=(data=fixture(),who=session)=>createPermissionAuthorizer({readSession:()=>who,readDirectory:()=>data});
const req=(capability='artwork.write',companyId='jie',targetEmployeeId=null)=>({companyId,capability,targetEmployeeId});
test('可信登入帳號綁定同一人複數角色及不同公司成員',()=>{
 const a=auth(fixture(),{activeEmail:' A@EXAMPLE.TEST ',effectiveEmail:'owner@example.test'});
 for(const r of [req(),req('accounting.calculate'),req('dispatch.write','dian'),req('journal.write.self','jie','e1')])assert.ok(a(r).allowed);
 assert.equal(a(req('artwork.write','dian')).allowed,false);
});
test('禁止客戶端冒充 verified、email、角色或共用碼',()=>{
 for(const extra of [{verified:true},{email:'a@example.test'},{roles:['artwork-editor']},{token:'shared-code'},{principalId:'p1'}])assert.equal(auth()({...req(),...extra}).reason,'request-invalid');
 for(const who of [{...session,activeEmail:''},{...session,verified:true},{...session,activeEmail:'shared:abc'},null])assert.equal(auth(fixture(),who)(req()).allowed,false);
});
test('錯誤執行持有者、外部網域與未綁定個人拒絕',()=>{
 for(const who of [{...session,effectiveEmail:'b@example.test'},{...session,activeEmail:'a@outside.test'},{...session,activeEmail:'unknown@example.test'},{...session,activeEmail:'owner@example.test'}])assert.equal(auth(fixture(),who)(req()).allowed,false);
});
test('本人不能以其他員工或另一公司員工 ID 寫入',()=>{
 const a=auth();assert.ok(a(req('journal.write.self','jie','e1')).allowed);
 for(const id of ['e2','d1',null])assert.equal(a(req('journal.write.self','jie',id)).allowed,false);
});
test('帳號、成員及名冊任一停用即拒絕',()=>{
 for(const field of ['accounts','memberships','roster']){const d=fixture();d[field][0].active=false;assert.equal(auth(d)(req()).allowed,false);}
});
test('單一公司撤權不影響其他公司有效成員',()=>{
 const d=fixture();d.memberships[0].active=false;const a=auth(d);
 assert.equal(a(req()).allowed,false);assert.ok(a(req('dispatch.write','dian')).allowed);
});
test('重複 email、principal、員工名冊、公司或成員拒絕',()=>{
 for(const field of ['accounts','roster','companies','memberships']){const d=fixture();d[field].push({...d[field][0]});assert.equal(auth(d)(req()).allowed,false);}
 const d=fixture();d.accounts[1].email=' A@EXAMPLE.TEST ';assert.equal(auth(d)(req()).allowed,false);
 const e=fixture();e.memberships[1].employeeId='e1';assert.equal(auth(e)(req()).allowed,false);
});
test('失效綁定、錯誤公司及不合法角色拒絕',()=>{
 for(const mutate of [d=>d.roster.shift(),d=>d.accounts.shift(),d=>d.memberships[0].companyId='unknown',d=>d.accounts[0].email='a@outside.test',d=>d.memberships[0].roles=['dispatch-editor'],d=>d.memberships[0].grants=['permission.write']]){const d=fixture();mutate(d);assert.equal(auth(d)(req()).allowed,false);}
});
test('每次重新取得伺服器資料，停用後不得沿用上一請求',()=>{
 let d=fixture(),calls=0;const a=createPermissionAuthorizer({readSession:()=>session,readDirectory:()=>{calls++;return d;}});
 assert.ok(a(req()).allowed);d=fixture();d.accounts[0].active=false;assert.equal(a(req()).allowed,false);assert.equal(calls,2);
});
test('後端資料讀取失敗預設拒絕，且不暴露例外內容',()=>{
 for(const adapters of [{readSession:()=>{throw Error('private');},readDirectory:fixture},{readSession:()=>session,readDirectory:()=>{throw Error('private');}}])assert.deepEqual(createPermissionAuthorizer(adapters)(req()),{allowed:false,reason:'server-directory-unavailable-or-invalid'});
 assert.throws(()=>createPermissionAuthorizer({}),/server-adapter-required/);
});
test('不改動名冊，敏感能力仍保留持有者守衛',()=>{
 const d=fixture(),before=JSON.stringify(d),a=auth(d);assert.ok(a(req()).allowed);assert.equal(a(req('permission.write')).allowed,false);assert.equal(JSON.stringify(d),before);
});
