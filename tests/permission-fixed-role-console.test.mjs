import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHmac,createHash} from 'node:crypto';
import * as roles from '../candidates/permissions/fixed-role-server.mjs';
const source=['../apps-script/shared/SharedAccess.gs','../candidates/permissions/FixedPersonDevice.gs','../candidates/permissions/FixedPersonIdentity.gs','../candidates/permissions/FixedPersonRoleConsole.gs'].map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
const owner='owner@example.test',code='C'.repeat(32),key='K'.repeat(48),property='WORKPULSE_FIXED_ROLE_CANDIDATE_V1';
function harness(){
 let active='',effective=owner,sheetId='sheet-a',people=[{id:'a',name:'員工 A',active:true},{id:'b',name:'員工 B',active:true}],locked=false,count=0,writes=0,busy=false,lost=false;
 const props={WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:code,WORKPULSE_SESSION_SIGNING_KEY:key,WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true'};
 const ctx=vm.createContext({WorkPulseFixedRoles:roles,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;if(k===property){writes++;if(lost)throw Error('lost');}}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{getUuid:()=>String(++count).padStart(32,'0'),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},tryLock:()=>{if(busy||locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},wpUnified_:()=>true,wpConfig_:()=>({adminEmail:owner,sheetId}),wsBook_:()=>({}),wsPeople_:(_,all)=>people.filter(p=>all||p.active)});
 vm.runInContext(source,ctx);
 const pair=(p='a')=>{const prior=active;active='';const g=ctx.wpAccessUnlock(code),r=ctx.wpFixedDeviceRequest_(p,g.token);active=owner;ctx.wpFixedDeviceApprove_(r.deviceId,p);active=prior;return r;};
 const read=()=>ctx.wpFixedRoleConsoleRead_(),save=(input,scope)=>ctx.wpFixedRoleConsoleSave_(input,scope);
 const check=(t,capability='artwork.write',targetEmployeeId=null)=>ctx.wpFixedRoleAuthorize_(t,{companyId:'jie',capability,targetEmployeeId});
 return {props,pair,read,save,check,active:v=>{active=v;},effective:v=>{effective=v;},sheet:v=>{sheetId=v;},stop:()=>{people[0].active=false;},busy:v=>{busy=v;},lost:v=>{lost=v;},writes:()=>writes,locked:()=>locked,revoke:(r,p)=>ctx.wpFixedDeviceRevoke_(r.deviceId,p)};
}
const input=(rev=0,overrides={})=>({companyId:'jie',employeeId:'a',expectedRevision:rev,requestId:'fixed-role-'+String(rev).padStart(4,'0'),active:true,roles:['staff','artwork-editor'],grants:[],...overrides});
test('owner console reads actual roster and device references, first assignment grants roles without Google staff account',()=>{
 const h=harness(),r=h.pair();assert.equal(h.check(r.token).allowed,false);assert.equal(h.read().ok,false);
 h.active(owner);const s=h.read();assert.equal(s.ok,true);assert.equal(s.revision,0);assert.equal(s.people[0].name,'員工 A');assert.equal(s.memberships[0].active,false);assert.equal(s.devices[0].deviceId,r.deviceId);assert.equal('token' in s.devices[0],false);assert.equal(JSON.stringify(s).includes(r.token),false);
 assert.equal(h.save(input(),s.scope).ok,true);h.active('');assert.equal(h.check(r.token).allowed,true);assert.equal(h.check(r.token,'journal.write.self','a').allowed,true);assert.equal(h.check(r.token,'journal.write.self','b').allowed,false);assert.equal(h.check(r.token,'permission.write').allowed,false);
});
test('only exact owner and scope may save; old revisions and malformed policies fail without writes',()=>{
 const h=harness();h.active(owner);const s=h.read();h.active('');assert.equal(h.save(input(),s.scope).ok,false);h.active(owner);h.effective('other@example.test');assert.equal(h.save(input(),s.scope).ok,false);h.effective(owner);
 assert.equal(h.save(input(),'f'.repeat(64)).reason,'scope-changed');assert.equal(h.save(input(1),s.scope).reason,'revision-conflict');assert.equal(h.save(input(0,{employeeId:'missing'}),s.scope).reason,'membership-missing');assert.equal(h.save(input(0,{roles:[],grants:['artwork.write']}),s.scope).reason,'policy-invalid');assert.equal(h.writes(),0);
 h.busy(true);assert.equal(h.save(input(),s.scope).reason,'lock-busy');h.busy(false);assert.equal(h.locked(),false);
});
test('lost response is recovered by exact request replay, with a single audit event',()=>{
 const h=harness();h.active(owner);const s=h.read();h.lost(true);assert.equal(h.save(input(),s.scope).reason,'commit-unknown');h.lost(false);
 assert.equal(h.save(input(),s.scope).replayed,true);assert.equal(h.writes(),1);assert.equal(h.read().audit.length,1);assert.equal(h.save(input(0,{roles:['staff']}),s.scope).reason,'request-reused');assert.equal(h.save(input(0,{requestId:'fixed-role-other'}),s.scope).reason,'revision-conflict');
});
test('role removal, device revocation and roster deactivation take effect on next authorization',()=>{
 const h=harness(),r=h.pair(),b=h.pair('b');h.active(owner);const s=h.read();assert.ok(h.save(input(),s.scope).ok);assert.ok(h.save(input(1,{employeeId:'b'}),s.scope).ok);
 h.active('');assert.ok(h.check(r.token).allowed);assert.ok(h.check(b.token).allowed);h.active(owner);assert.ok(h.save(input(2,{roles:['staff','artwork-viewer']}),s.scope).ok);
 h.active('');assert.equal(h.check(r.token).allowed,false);assert.ok(h.check(r.token,'artwork.read').allowed);
 h.active(owner);h.revoke(b,'b');h.active('');assert.equal(h.check(b.token).allowed,false);h.stop();assert.equal(h.check(r.token,'artwork.read').allowed,false);
 h.active(owner);assert.equal(h.save(input(3),s.scope).reason,'membership-missing');assert.equal(h.read().people[0].active,false);
});
test('corrupted role history and changed company scope fail closed',()=>{
 for(const alter of [h=>{h.props[property]='bad';},h=>{const s=JSON.parse(h.props[property]);s.audit[0].before.active=true;h.props[property]=JSON.stringify(s);},h=>h.sheet('sheet-b')]){
  const h=harness(),r=h.pair();h.active(owner);const s=h.read();assert.ok(h.save(input(),s.scope).ok);alter(h);assert.equal(h.read().ok,false);h.active('');assert.equal(h.check(r.token).allowed,false);
 }
});
test('role history capacity rejects before writing and retains valid prior records',()=>{
 const h=harness();h.active(owner);const s=h.read();let capacity=false;
 for(let rev=0;rev<=64;rev++){
  const before=h.props[property],r=h.save(input(rev,{roles:rev%2?['staff']:['staff','artwork-editor']}),s.scope);
  if(!r.ok){assert.ok(['audit-capacity','snapshot-capacity'].includes(r.reason));assert.equal(h.props[property],before);assert.equal(h.read().revision,rev);capacity=true;break;}
 }
 assert.equal(capacity,true);assert.equal(h.locked(),false);
});
