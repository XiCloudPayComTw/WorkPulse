import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHmac,createHash} from 'node:crypto';
import * as artwork from '../src/features/artwork/server-entry.js';
import * as roles from '../candidates/permissions/fixed-role-server.mjs';
const sources=['../apps-script/shared/SharedAccess.gs','../candidates/permissions/FixedPersonDevice.gs','../candidates/permissions/FixedPersonIdentity.gs','../candidates/permissions/FixedPersonRoleConsole.gs','../apps-script/artwork/ArtworkCandidate.gs','../apps-script/artwork/ArtworkFixedRoleCandidate.gs'];
const source=sources.map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
// Normalize VM-only request objects for the external Node policy module; bundled GAS uses one realm.
const vmRoles={...roles,createFixedPersonAuthorizer:o=>{const f=roles.createFixedPersonAuthorizer(o);return (t,r)=>f(t,JSON.parse(JSON.stringify(r)));}};
const owner='owner@example.test',code='C'.repeat(32),key='K'.repeat(48),ns='a'.repeat(32);
function harness(){
 let active='',effective=owner,locked=false,count=0,opens=0,paused=false,lost=false,formula=false,month=false,onLock=null;
 const people=[{id:'a',name:'A',active:true},{id:'b',name:'B',active:true}],events=[['workpulse:jie:artwork:events:v1']],guard=[['workpulse:jie:artwork:fixed-role:v1:'+ns]];
 const props={WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:code,WORKPULSE_SESSION_SIGNING_KEY:key,WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'art',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns};
 function sheet(name,rows){return {getName:()=>name,getLastRow:()=>rows.length,getLastColumn:()=>1,getRange:(r,c,n,w)=>({getValues:()=>rows.slice(r-1,r-1+n),getFormulas:()=>Array.from({length:n},()=>[formula?'=bad':''])}),appendRow:r=>{assert.ok(locked);rows.push(r);}};}
 const sheets=[sheet('LabGuard',guard),sheet('ArtworkEvents',events)];
 const book={getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.getName()===n)};
 const ctx=vm.createContext({WorkPulseArtworkServer:artwork,WorkPulseFixedRoles:vmRoles,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{getUuid:()=>String(++count).padStart(32,'0'),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(onLock)onLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},wpUnified_:()=>true,wpConfig_:()=>({adminEmail:owner,sheetId:'control'}),wsBook_:()=>({}),wsPeople_:(_,all)=>people.filter(p=>all||p.active),wpSheet_:(_,name)=>name,wpRows_:name=>{assert.equal(name,'MonthIndex');return month?[{spreadsheetId:'art'}]:[];},wpFieldPause_:()=>paused,SpreadsheetApp:{openById:id=>{assert.equal(id,'art');opens++;return book;},flush:()=>{if(lost)throw Error('lost');}}});
 vm.runInContext(source,ctx);
 const asOwner=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
 const pair=id=>{const g=ctx.wpAccessUnlock(code),r=ctx.wpFixedDeviceRequest_(id,g.token);asOwner(()=>ctx.wpFixedDeviceApprove_(r.deviceId,id));return r;};
 const setRoles=(id,roles)=>asOwner(()=>{const s=ctx.wpFixedRoleConsoleRead_();const r=ctx.wpFixedRoleConsoleSave_({companyId:'jie',employeeId:id,expectedRevision:s.revision,requestId:'fixed-art-role-'+s.revision,active:true,roles,grants:[]},s.scope);assert.ok(r.ok,JSON.stringify(r));});
 const status=(t,c='jie')=>ctx.wpFixedArtworkStatus_(c,t),read=(t,s)=>ctx.wpFixedArtworkRead_('jie',t,s),execute=(t,s,i)=>ctx.wpFixedArtworkExecute_('jie',t,s,i);
 return {props,people,events,guard,pair,setRoles,status,read,execute,asOwner,opens:()=>opens,locked:()=>locked,active:v=>{active=v;},effective:v=>{effective=v;},paused:v=>{paused=v;},lost:v=>{lost=v;},formula:v=>{formula=v;},month:v=>{month=v;},onLock:fn=>{onLock=fn;},revoke:(r,id)=>asOwner(()=>ctx.wpFixedDeviceRevoke_(r.deviceId,id))};
}
const req=(id,rev=0)=>({companyId:'jie',requestId:'fixed-art-req-'+id,expectedRevision:rev,command:{type:'store.add',id,name:'測試店 '+id}});
test('fixed employee role controls actual artwork read/write; no Google account required',()=>{
 const h=harness(),a=h.pair('a');assert.equal(h.status(a.token).allowed,false);assert.equal(h.opens(),0);
 h.setRoles('a',['staff','artwork-viewer']);const s=h.status(a.token);assert.equal(s.allowed,true);assert.equal(s.writesEnabled,false);assert.equal(h.opens(),0);assert.equal(h.read(a.token,s.scope).revision,0);
 assert.throws(()=>h.execute(a.token,s.scope,req('a')),/寫入未授權/);assert.equal(h.events.length,1);
 h.setRoles('a',['staff','artwork-editor']);assert.equal(h.status(a.token).scope,s.scope);const r=h.execute(a.token,s.scope,req('a'));assert.equal(r.revision,1);assert.equal(JSON.parse(h.events[1][0]).actor,'employee:a');
 assert.equal(h.locked(),false);
});
test('owner route explicitly verified; invalid credential never falls back even for owner',()=>{
 const h=harness();assert.equal(h.status(null).allowed,false);assert.equal(h.status('bad').allowed,false);
 h.asOwner(()=>{const s=h.status(null);assert.ok(s.allowed);assert.equal(h.status('bad').allowed,false);assert.equal(h.status(undefined).allowed,false);assert.equal(h.status(null,'dian').allowed,false);h.execute(null,s.scope,req('owner'));});
 assert.equal(JSON.parse(h.events[1][0]).actor,'owner:'+owner);h.effective('wrong@example.test');h.active(owner);assert.equal(h.status(null).allowed,false);
});
test('scope and request identity isolate employees; downgrade permits only original committed replay',()=>{
 const h=harness(),a=h.pair('a'),b=h.pair('b');h.setRoles('a',['artwork-editor']);h.setRoles('b',['artwork-editor']);
 const sa=h.status(a.token),sb=h.status(b.token);assert.notEqual(sa.scope,sb.scope);assert.throws(()=>h.read(b.token,sa.scope),/範圍/);
 h.lost(true);assert.throws(()=>h.execute(a.token,sa.scope,req('x')),/lost/);h.lost(false);h.setRoles('a',['artwork-viewer']);
 assert.equal(h.execute(a.token,sa.scope,req('x')).deduplicated,true);assert.throws(()=>h.execute(b.token,sb.scope,req('x')),/重複使用/);
 assert.throws(()=>h.execute(a.token,sa.scope,req('y',1)),/寫入未授權/);assert.equal(h.events.length,2);
});
test('revoke inside lock, stop employee, global pause and disable reject writes',()=>{
 const h=harness(),a=h.pair('a');h.setRoles('a',['artwork-editor']);const s=h.status(a.token);
 h.paused(true);assert.throws(()=>h.execute(a.token,s.scope,req('a')),/維護中/);h.paused(false);
 h.props.WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED='false';assert.throws(()=>h.execute(a.token,s.scope,req('a')),/寫入未授權/);h.props.WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED='true';
 h.onLock(()=>{h.people[0].active=false;});assert.throws(()=>h.execute(a.token,s.scope,req('a')));h.onLock(null);assert.equal(h.events.length,1);assert.equal(h.locked(),false);
 h.people[0].active=true;h.revoke(a,'a');assert.equal(h.status(a.token).allowed,false);h.props.WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED='false';assert.equal(h.asOwner(()=>h.status(null)).allowed,false);
});
test('dedicated workbook guard and month exclusion reject wrong resources and formulas',()=>{
 const h=harness(),a=h.pair('a');h.setRoles('a',['artwork-editor']);const s=h.status(a.token);
 h.month(true);assert.throws(()=>h.read(a.token,s.scope),/月檔/);assert.equal(h.opens(),0);h.month(false);
 h.guard[0][0]='wrong';assert.throws(()=>h.read(a.token,s.scope),/標記/);h.guard[0][0]='workpulse:jie:artwork:fixed-role:v1:'+ns;
 h.formula(true);assert.throws(()=>h.read(a.token,s.scope),/標記|公式/);h.formula(false);
 h.props.WORKPULSE_ARTWORK_SHEET_ID='control';assert.equal(h.status(a.token).allowed,false);assert.equal(h.events.length,1);
});
test('structured conflicts remain rejected, not falsely committed',()=>{
 const h=harness(),a=h.pair('a');h.setRoles('a',['artwork-editor']);const s=h.status(a.token);h.execute(a.token,s.scope,req('a'));
 const r=h.execute(a.token,s.scope,req('b'));assert.equal(r.kind,'rejected');assert.equal(r.code,'conflict');assert.equal(h.events.length,2);
});
