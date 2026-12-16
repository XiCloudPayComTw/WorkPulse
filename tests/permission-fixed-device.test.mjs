import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {createFixedPersonAuthorizer} from '../candidates/permissions/fixed-person-access.mjs';
const source=['../apps-script/shared/SharedAccess.gs','../candidates/permissions/FixedPersonDevice.gs','../candidates/permissions/FixedPersonIdentity.gs'].map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
const DAY=86400000,owner='owner@example.test',code='C'.repeat(32),key='K'.repeat(48),property='WORKPULSE_FIXED_DEVICE_CANDIDATE_V1';
function harness(){
 let now=1800000000000,active='',effective=owner,sheetId='sheet-a',people=[{id:'a',name:'A'},{id:'b',name:'B'}],locked=false,count=0,writes=0;
 const props={WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:code,WORKPULSE_SESSION_SIGNING_KEY:key,WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true'};
 const rows=['a','b'].map(id=>({companyId:'jie',principalId:id,employeeId:id,active:true,roles:['staff','artwork-editor'],grants:[]}));
 const ctx=vm.createContext({Date:{now:()=>now},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;if(k===property)writes++;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{getUuid:()=>String(++count).padStart(32,'0'),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest()},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},wpUnified_:()=>true,wpConfig_:()=>({adminEmail:owner,sheetId}),wsBook_:()=>({}),wsPeople_:(_,includeInactive)=>{assert.equal(includeInactive,false);return people;}});
 vm.runInContext(source,ctx);
 const authorize=createFixedPersonAuthorizer({readIdentity:t=>ctx.wpFixedPersonPermissionIdentity_(t),readMemberships:()=>rows});
 const check=t=>authorize(t,{companyId:'jie',capability:'artwork.write',targetEmployeeId:null}).allowed;
 const grant=()=>ctx.wpAccessUnlock(code).token;
 const request=(id,g=grant())=>ctx.wpFixedDeviceRequest_(id,g);
 const approve=(id,person)=>ctx.wpFixedDeviceApprove_(id,person);
 const pair=(person='a')=>{const r=request(person);active=owner;const a=approve(r.deviceId,person);active='';return {...r,...a};};
 const v2=()=>{const body='v2.'+(now+60000)+'.'+'f'.repeat(32)+'.a';return body+'.'+createHmac('sha256',key).update('workpulse:fixed-person-session:'+body+':'+code).digest('base64url');};
 return {props,rows,check,grant,request,approve,pair,v2,list:()=>ctx.wpFixedDeviceList_(),revoke:(id,p)=>ctx.wpFixedDeviceRevoke_(id,p),renew:t=>ctx.wpFixedDeviceRenew_(t),identity:t=>ctx.wpFixedPersonPermissionIdentity_(t),active:v=>{active=v;},effective:v=>{effective=v;},sheet:v=>{sheetId=v;},people:v=>{people=v;},advance:ms=>{now+=ms;},now:()=>now,writes:()=>writes,locked:()=>locked};
}
test('fresh shared-code grant creates pending pairing; only verified owner may approve or list',()=>{
 const h=harness(),g=h.grant(),r=h.request('a',g);assert.equal(h.request('a',g).token,r.token);assert.equal(h.check(r.token),false);
 assert.throws(()=>h.request('b',g));assert.throws(()=>h.approve(r.deviceId,'a'));assert.throws(h.list);
 h.active(owner);h.effective('other@example.test');assert.throws(()=>h.approve(r.deviceId,'a'));h.effective(owner);
 assert.throws(()=>h.approve(r.deviceId,'b'));assert.equal(h.list()[0].employeeId,'a');assert.equal('token' in h.list()[0],false);
 const a=h.approve(r.deviceId,'a');assert.equal(a.expiresAt,h.now()+30*DAY);assert.equal(a.hardExpiresAt,h.now()+365*DAY);
 h.active('');assert.equal(h.check(r.token),true);assert.equal(h.identity(r.token).employeeId,'a');assert.throws(()=>h.request('a',g));assert.equal(h.locked(),false);
});
test('legacy v2, raw code, pending grant, forged token and client claims never authorize new roles',()=>{
 const h=harness(),r=h.pair();
 for(const t of [h.v2(),code,h.grant(),r.token.slice(0,-1)+'!',r.deviceId,{verified:true,employeeId:'a'},null])assert.equal(h.check(t),false);
 assert.throws(()=>h.request('a',h.v2()));h.rows[0].roles=['staff'];assert.equal(h.check(r.token),false);
});
test('pairing expires with grant and stopped employees cannot be approved or renewed',()=>{
 const h=harness(),r=h.request('a');h.advance(5*60000);h.active(owner);assert.throws(()=>h.approve(r.deviceId,'a'));
 h.active('');const a=h.pair();h.people([{id:'b'}]);assert.equal(h.check(a.token),false);assert.throws(()=>h.renew(a.token));
 const b=h.request('b');h.people([]);h.active(owner);assert.throws(()=>h.approve(b.deviceId,'b'));
});
test('renewal keeps token and extends 30-day window only when needed, never past 365 days',()=>{
 const h=harness(),r=h.pair(),initial=h.writes();assert.equal(h.renew(r.token).expiresAt,r.expiresAt);assert.equal(h.writes(),initial);
 h.advance(16*DAY);assert.equal(h.renew(r.token).expiresAt,h.now()+30*DAY);assert.equal(h.writes(),initial+1);assert.equal(h.check(r.token),true);
 for(let i=0;i<21;i++){h.advance(16*DAY);h.renew(r.token);}
 h.advance(12*DAY);assert.equal(h.renew(r.token).expiresAt,r.hardExpiresAt);h.advance(DAY);assert.equal(h.now(),r.hardExpiresAt);assert.equal(h.check(r.token),false);assert.throws(()=>h.renew(r.token));
});
test('individual revocation does not affect other devices; old grant cannot re-enroll revoked id',()=>{
 const h=harness(),g=h.grant(),r=h.request('a',g);h.active(owner);h.approve(r.deviceId,'a');h.active('');
 const b=h.pair('a');assert.throws(()=>h.revoke(r.deviceId,'a'));h.active(owner);assert.throws(()=>h.revoke(r.deviceId,'b'));h.revoke(r.deviceId,'a');h.active('');
 assert.equal(h.check(r.token),false);assert.equal(h.check(b.token),true);assert.throws(()=>h.renew(r.token));assert.throws(()=>h.request('a',g));h.advance(5*60000);assert.throws(()=>h.request('a',g));
});
test('expiry, wrong owner execution, secret or sheet change, disabled mode and corrupted registry fail closed',()=>{
 for(const change of [h=>h.advance(30*DAY),h=>h.effective('other@example.test'),h=>h.sheet('sheet-b'),h=>{h.props.WORKPULSE_SESSION_SIGNING_KEY='R'.repeat(48);},h=>{h.props.WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED='false';},h=>{h.props[property]='broken';},h=>{const s=JSON.parse(h.props[property]);s.records.push(s.records[0]);h.props[property]=JSON.stringify(s);}]){
  const h=harness(),r=h.pair();change(h);assert.equal(h.check(r.token),false);assert.throws(()=>h.renew(r.token));assert.equal(h.locked(),false);
 }
});
test('bounded candidate registry refuses extra device without mutating prior credentials',()=>{
 const h=harness(),r=h.pair();for(let i=1;i<32;i++)h.pair();
 const before=h.props[property];assert.throws(()=>h.request('b'),/容量/);assert.equal(h.props[property],before);assert.equal(h.check(r.token),true);assert.equal(h.locked(),false);
});
