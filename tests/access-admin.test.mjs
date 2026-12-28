// DQ：模擬正式管理端 RPC 回應，驗證前端只於當前頁面保留配對明碼。
import test from 'node:test';
import assert from 'node:assert/strict';
import {accessAdminState,accessPersonReady,renderAccessAdmin,runAccessAdmin,selectAccessAdminPerson,clearAccessAdminCode,resetAccessAdmin} from '../src/features/admin/admin.js';

test('管理介面讀取清冊、明碼只出現在當前畫面，離頁後不套用晚到回應',async()=>{
 const code='A'.repeat(43),snapshot={enabled:true,rolesEnabled:true,people:[{id:'a',name:'<員工 A>',role:null},{id:'b',name:'員工 B',role:null}],devices:[]};
 let held;
 globalThis.google={script:{run:{withSuccessHandler(ok){return {...this,ok};},withFailureHandler(fail){return {...this,fail};},wpOwnerAccessAdmin(input){
  if(input.action==='status')this.ok(snapshot);
  if(input.action==='pair'){if(input.personId==='b')held=()=>this.ok({prepared:true,personId:'b',code,expiresAt:Date.now()+600000});else this.ok({prepared:true,personId:'a',code,expiresAt:Date.now()+600000});}
 }}}};
 try{
  resetAccessAdmin();assert.doesNotMatch(renderAccessAdmin(),/產生一次性配對碼/);
  await runAccessAdmin({action:'status'});assert.equal(accessAdminState.personId,'a');assert.match(renderAccessAdmin(),/&lt;員工 A&gt;/);
  await runAccessAdmin({action:'pair',personId:'a'});assert.match(renderAccessAdmin(),new RegExp(code));
  clearAccessAdminCode();assert.doesNotMatch(renderAccessAdmin(),new RegExp(code));
  selectAccessAdminPerson('b');const pending=runAccessAdmin({action:'pair',personId:'b'});
  resetAccessAdmin();held();await pending;assert.equal(accessAdminState.code,null);assert.equal(accessAdminState.data,null);
 }finally{resetAccessAdmin();delete globalThis.google;}
});

test('owner console shows only company-specific dispatch role choices',()=>{
 resetAccessAdmin();
 try{
  accessAdminState.data={enabled:true,rolesEnabled:true,company:'dian',people:[{id:'a',name:'員工',role:null}],devices:[]};accessAdminState.personId='a';
  const html=renderAccessAdmin();assert.match(html,/data-access-role="dispatch-viewer"/);assert.match(html,/data-access-role="dispatch-editor"/);assert.match(html,/data-access-grant="dispatch.write"/);assert.doesNotMatch(html,/data-access-role="staff"|data-access-grant="journal.write.self"/);
 }finally{resetAccessAdmin();}
});

test('owner console offers explicit jie design roles without showing dian roles',()=>{
 resetAccessAdmin();
 try{
  accessAdminState.data={enabled:true,rolesEnabled:true,company:'jie',people:[{id:'a',name:'員工',role:null}],devices:[]};accessAdminState.personId='a';
  const html=renderAccessAdmin();assert.match(html,/data-access-role="design-viewer"/);assert.match(html,/data-access-role="design-editor"/);assert.match(html,/data-access-grant="design.write"/);assert.doesNotMatch(html,/data-access-role="dispatch-editor"/);
 }finally{resetAccessAdmin();}
});

test('owner sees actionable setup state and role-first pairing without granting new permissions',()=>{
 resetAccessAdmin();
 const employee={id:'a',name:'員工',role:null};
 try{
  accessAdminState.data={enabled:false,rolesEnabled:false,setupState:'shared-config-invalid',people:[employee],devices:[]};
  assert.match(renderAccessAdmin(),/尚未通過安全檢查/);
  assert.match(renderAccessAdmin(),/員工/);assert.doesNotMatch(renderAccessAdmin(),/data-action="access-admin-pair"/);
  const data={enabled:true,rolesEnabled:true,setupState:'ready',company:'jie',people:[employee],devices:[]};
  accessAdminState.data=data;accessAdminState.personId='a';
  assert.equal(accessPersonReady(data,employee),false);assert.match(renderAccessAdmin(),/data-action="access-admin-pair" disabled/);
  employee.role={active:true,revision:1,roles:['staff'],grants:[]};
  assert.equal(accessPersonReady(data,employee),true);
  assert.match(renderAccessAdmin(),/已配置有效角色 1 人/);assert.doesNotMatch(renderAccessAdmin(),/data-action="access-admin-pair" disabled/);
  employee.role.active=false;assert.equal(accessPersonReady(data,employee),false);
  employee.role.active=true;employee.role.roles=[];assert.equal(accessPersonReady(data,employee),false);
 }finally{resetAccessAdmin();}
});
