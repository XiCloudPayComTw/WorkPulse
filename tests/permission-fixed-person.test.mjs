import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {createFixedPersonAuthorizer} from '../candidates/permissions/fixed-person-access.mjs';
const source=['../apps-script/shared/SharedAccess.gs','../candidates/permissions/FixedPersonIdentity.gs'].map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
const owner='owner@example.test',code='C'.repeat(32),key='K'.repeat(48),nonce='a'.repeat(32);
function harness(){
 let active='',effective=owner,people=[{id:'a'},{id:'b'}],secret=key,mode='shared-code';
 let rows=[{companyId:'jie',principalId:'a',employeeId:'a',active:true,roles:['staff','artwork-editor'],grants:[]},{companyId:'jie',principalId:'b',employeeId:'b',active:true,roles:['staff'],grants:[]}];
 const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>({WORKPULSE_ACCESS_MODE:mode,WORKPULSE_SHARED_ACCESS_CODE:code,WORKPULSE_SESSION_SIGNING_KEY:secret})[k]})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest()},wpUnified_:()=>true,wpConfig_:()=>({adminEmail:owner}),wsBook_:()=>({}),wsPeople_:(_,includeInactive)=>{assert.equal(includeInactive,false);return people;}});
 vm.runInContext(source,ctx);
 const authorize=createFixedPersonAuthorizer({readIdentity:t=>ctx.wpFixedPersonPermissionIdentity_(t),readMemberships:()=>rows});
 const sign=(body)=>body+'.'+createHmac('sha256',key).update('workpulse:fixed-person-session:'+body+':'+code).digest('base64url');
 const token=(id='a',expiry=Date.now()+60000)=>sign('v2.'+expiry+'.'+nonce+'.'+id);
 return {token,grant:()=>sign('v1.'+(Date.now()+60000)+'.'+nonce),check:(t,capability='artwork.write',targetEmployeeId=null,companyId='jie')=>authorize(t,{companyId,capability,targetEmployeeId}),authorize,rows,stop:()=>{people=[{id:'b'}];},rotate:()=>{secret='R'.repeat(48);},effective:v=>{effective=v;},active:v=>{active=v;},mode:v=>{mode=v;}};
}
test('原站真 HMAC 驗證程式接受無 Google 帳號的固定員工，角色聯集沿用',()=>{
 const h=harness(),t=h.token();assert.equal(h.check(t).allowed,true);assert.equal(h.check(t,'journal.write.self','a').allowed,true);assert.equal(h.check(t,'journal.write.self','b').allowed,false);assert.equal(h.check(t,'permission.write').allowed,false);assert.equal(h.check(t,'dispatch.write',null,'dian').allowed,false);assert.equal(h.check(h.token('b')).allowed,false);
});
test('共用碼、未綁定 grant、竄改 token、到期及前端聲稱身分皆拒絕',()=>{
 const h=harness();for(const t of [code,h.grant(),h.token().replace(/.$/,'!'),h.token('a',Date.now()-1000),h.token('unknown'),{employeeId:'a',verified:true},null])assert.equal(h.check(t).allowed,false);
 assert.equal(h.authorize(h.token(),{companyId:'jie',capability:'artwork.write',targetEmployeeId:null,employeeId:'b'}).allowed,false);
});
test('每次重新讀取角色與在職名冊，降權及停用立即拒絕',()=>{
 const h=harness(),t=h.token();assert.equal(h.check(t).allowed,true);h.rows[0].roles=['staff','artwork-viewer'];assert.equal(h.check(t).allowed,false);assert.equal(h.check(t,'artwork.read').allowed,true);h.stop();assert.equal(h.check(t,'artwork.read').allowed,false);
});
test('錯誤執行者、停用 shared-code、秘密輪換及異常目錄均拒絕',()=>{
 for(const mutate of [h=>h.effective('wrong@example.test'),h=>h.mode('domain'),h=>h.rotate(),h=>{h.rows[0].principalId='unrelated';},h=>{h.rows.push({...h.rows[0]});},h=>{h.rows[0].active=false;}]){
  const h=harness(),t=h.token();mutate(h);assert.equal(h.check(t).allowed,false);
 }
 const h=harness();h.active(owner);assert.equal(h.check(null).allowed,false);
});
