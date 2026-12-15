import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHmac,createHash} from 'node:crypto';
import * as roles from '../candidates/permissions/fixed-role-server.mjs';
import {fixedRoleTransport} from '../candidates/permissions/fixed-role-transport.mjs';
import {createPermissionJournal,JOURNAL_KEY} from '../candidates/permissions/permission-journal.mjs';
let shared=readFileSync(new URL('../apps-script/shared/SharedAccess.gs',import.meta.url),'utf8');
for(const [a,b] of Object.entries({WORKPULSE_ACCESS_MODE:'WP_FIXED_LAB_ACCESS_MODE',WORKPULSE_SHARED_ACCESS_CODE:'WP_FIXED_LAB_ACCESS_CODE',WORKPULSE_SESSION_SIGNING_KEY:'WP_FIXED_LAB_SIGNING_KEY',WORKPULSE_CODE_FAILURE_WINDOW:'WP_FIXED_LAB_FAILURE_WINDOW',WORKPULSE_FIXED_GRANTS:'WP_FIXED_LAB_UNUSED_GRANTS'}))shared=shared.replaceAll(a,b);
for(const name of ['wpAccessStatus','wpAccessUnlock','wpAccessBind'])shared=shared.replace('function '+name+'(','function '+name+'_(');
const source=shared+'\n'+['FixedPersonDevice.gs','FixedPersonIdentity.gs','FixedPersonRoleConsole.gs','FixedPersonLab.gs'].map(p=>readFileSync(new URL('../candidates/permissions/'+p,import.meta.url),'utf8')).join('\n');
const owner='owner@example.test',code='C'.repeat(32);
// The VM harness imports the server module from Node's outer realm; normalize only
// its private request object at the test boundary. The real bundled GAS runs in one realm.
const vmRoles={...roles,createFixedPersonAuthorizer:options=>{
 const authorize=roles.createFixedPersonAuthorizer(options);
 return (token,request)=>authorize(token,JSON.parse(JSON.stringify(request)));
}};
function harness(){
 let active='',effective=owner,locked=false,count=0,now=1800000000000;
 const props={WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:code,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:false}])};
 const ctx=vm.createContext({Date:{now:()=>now},WorkPulseFixedRoles:vmRoles,WP_FIXED_LAB_PAIR_HTML:'pair',HtmlService:{createHtmlOutput:html=>({setTitle:()=>html}),createHtmlOutputFromFile:name=>({setTitle:()=>name})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{getUuid:()=>String(++count).padStart(32,'0'),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})}});
 vm.runInContext(source,ctx);
 return {ctx,props,active:v=>{active=v;},effective:v=>{effective=v;},advance:v=>{now+=v;}};
}
test('isolated public RPCs connect employee pairing to owner console and actual role decision',()=>{
 const h=harness(),c=h.ctx;assert.equal(c.doGet({}),'pair');assert.throws(()=>c.doGet({parameter:{view:'permissions'}}));assert.equal(c.wpFixedLabRead().ok,false);
 const g=c.wpFixedLabUnlock(code);assert.equal(g.people.length,1);const p=c.wpFixedLabPair('test-a',g.token);assert.equal(c.wpFixedLabCheck(p.token).ok,false);assert.equal(c.wpFixedLabApprove(p.deviceId,'test-a','x').ok,false);
 h.active(owner);assert.equal(c.doGet({parameter:{view:'permissions'}}),'Index');const s=c.wpFixedLabRead();assert.equal(s.ok,true);assert.equal(s.people[0].name,'測試員工 A');assert.equal(s.devices[0].deviceId,p.deviceId);assert.equal(JSON.stringify(s).includes(p.token),false);
 assert.equal(c.wpFixedLabApprove(p.deviceId,'test-a','f'.repeat(64)).ok,false);assert.equal(c.wpFixedLabApprove(p.deviceId,'test-a',s.scope).ok,true);
 h.active('');assert.equal(c.wpFixedLabCheck(p.token).ok,true);assert.equal(c.wpFixedLabCheck(p.token).artworkWrite,false);
 const input={companyId:'jie',employeeId:'test-a',expectedRevision:0,requestId:'fixed-lab-role-1',active:true,roles:['staff','artwork-editor'],grants:[]};
 assert.equal(c.wpFixedLabSave(input,s.scope).ok,false);h.active(owner);assert.equal(c.wpFixedLabSave(input,s.scope).ok,true);assert.equal(c.wpFixedLabSave(input,s.scope).replayed,true);
 h.active('');assert.equal(c.wpFixedLabCheck(p.token).artworkWrite,true);h.active(owner);assert.equal(c.wpFixedLabRevoke(p.deviceId,'test-a',s.scope).ok,true);
 h.active('');assert.equal(c.wpFixedLabCheck(p.token).ok,false);
});
test('production configuration, non-test roster and incorrect effective owner are rejected',()=>{
 for(const change of [h=>{h.props.WORKPULSE_SHEET_ID='production';},h=>{h.props.WP_FIXED_LAB_ROSTER=JSON.stringify([{id:'real-a',name:'Real',active:true}]);},h=>{h.effective('wrong@example.test');}]){
  const h=harness();change(h);h.active(owner);assert.equal(h.ctx.wpFixedLabRead().ok,false);assert.throws(()=>h.ctx.wpFixedLabUnlock(code));
 }
});
test('fixed console transport targets only isolated endpoints and keeps journal separate from E',async()=>{
 let success,failure;const calls=[];const runner={withSuccessHandler(fn){success=fn;return this;},withFailureHandler(fn){failure=fn;return this;}};
 for(const name of ['wpFixedLabRead','wpFixedLabSave','wpFixedLabApprove','wpFixedLabRevoke'])runner[name]=(...args)=>{calls.push([name,...args]);if(name==='wpFixedLabRevoke')failure('private');else success({ok:true});};
 const t=fixedRoleTransport(runner);await t.read();await t.save({},'scope');await t.approve('id','person','scope');await assert.rejects(t.revoke('id','person','scope'),/rpc-unavailable/);
 assert.deepEqual(calls.map(x=>x[0]),['wpFixedLabRead','wpFixedLabSave','wpFixedLabApprove','wpFixedLabRevoke']);
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},locks={request:async(k,o,fn)=>fn()};
 const old=createPermissionJournal({storage,locks}),current=createPermissionJournal({storage,locks,key:'workpulse:fixed-role-lab:pending:v1'});
 const pending={scope:'a'.repeat(64),input:{companyId:'jie',employeeId:'test-a',expectedRevision:0,requestId:'fixed-lab-role-1',active:true,roles:['staff'],grants:[]}};
 old.write(pending);assert.equal(current.read(),null);current.write(pending);current.clear(pending);assert.notEqual(storage.getItem(JOURNAL_KEY),null);
});

test('browser resume preserves pending pairing and renews active device within server scope',()=>{
 const h=harness(),c=h.ctx,g=c.wpFixedLabUnlock(code),p=c.wpFixedLabPair('test-a',g.token),scope=c.wpFixedDeviceContext_().scope;
 assert.equal(c.wpFixedLabResume(p.token,scope).status,'pending');assert.equal(c.wpFixedLabResume(p.token,'z'.repeat(43)).status,'scope-changed');
 h.active(owner);const s=c.wpFixedLabRead(),a=c.wpFixedLabApprove(p.deviceId,'test-a',s.scope);h.active('');
 const initial=c.wpFixedLabResume(p.token,scope);assert.equal(initial.status,'active');assert.equal(initial.expiresAt,a.device.expiresAt);assert.equal('token' in initial,false);
 h.advance(16*86400000);const renewed=c.wpFixedLabResume(p.token,scope);assert.equal(renewed.status,'active');assert.equal(renewed.expiresAt,initial.expiresAt+16*86400000);
 h.effective('other@example.test');assert.equal(c.wpFixedLabResume(p.token,scope).status,'unavailable');h.effective(owner);
 h.active(owner);assert.equal(c.wpFixedLabRevoke(p.deviceId,'test-a',s.scope).ok,true);h.active('');assert.equal(c.wpFixedLabResume(p.token,scope).status,'invalid');
});
