import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,createHmac} from 'node:crypto';
import * as roles from '../candidates/permissions/fixed-role-server.mjs';
const source=['../apps-script/shared/SharedAccess.gs','../candidates/permissions/FixedPersonDevice.gs','../candidates/permissions/FixedPersonIdentity.gs','../candidates/permissions/FixedPersonRoleConsole.gs','../apps-script/journals/Simple.gs','../apps-script/journals/FixedRoleCandidate.gs'].map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
const vmRoles={...roles,createFixedPersonAuthorizer:o=>{const f=roles.createFixedPersonAuthorizer(o);return (t,r)=>f(t,JSON.parse(JSON.stringify(r)));}};
const owner='owner@example.test',code='C'.repeat(32);
function harness(){
 let active='',effective=owner,locked=false,count=0,paused=false,monthReads=0,onLock=null;
 const people=[{employeeId:'a',name:'員工 A',role:'staff',active:true},{employeeId:'b',name:'員工 B',role:'staff',active:true},{employeeId:'c',name:'離職 C',role:'staff',active:false}];
 const control={Employees:people,Projects:[{name:'測試專案',active:true}]},month={Audit:[],Journals:people.map((p,i)=>({journalId:'j'+i,date:'2026-12-01',employeeId:p.employeeId,revision:1,updatedAt:'2026-12-01',note:p.name,tomorrow:''})),Tasks:[]};
 const props={WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:code,WORKPULSE_SESSION_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED:'true'};
 const ctx=vm.createContext({WorkPulseFixedRoles:vmRoles,WP_STATUS:['done','doing','blocked'],PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{getUuid:()=>String(++count).padStart(32,'0'),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(onLock)onLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},wpUnified_:()=>true,wpConfig_:()=>({adminEmail:owner,sheetId:'control'}),wpController_:()=>control,wpRows_:s=>s,wpSheet_:(b,n)=>b[n],wpPlainText_:v=>String(v||''),wpActive_:v=>v===true,wpMonth_:v=>{if(!/^\d{4}-\d{2}$/.test(v))throw Error('month');return v;},wpDate_:v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('date');return v;},wpText_:(v,max)=>String(v||'').slice(0,max),wsCategories_:()=>['其他'],wpMonthFile_:(_,m,create)=>{assert.equal(create,false);monthReads++;return m==='2026-12'?month:null;},wpFieldPause_:()=>paused});
 vm.runInContext(source,ctx);
 const asOwner=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
 const pair=id=>{const g=ctx.wpAccessUnlock(code),r=ctx.wpFixedDeviceRequest_(id,g.token);asOwner(()=>ctx.wpFixedDeviceApprove_(r.deviceId,id));return r;};
 const setRoles=(id,roles)=>asOwner(()=>{const s=ctx.wpFixedRoleConsoleRead_(),r=ctx.wpFixedRoleConsoleSave_({companyId:'jie',employeeId:id,expectedRevision:s.revision,requestId:'journal-role-'+s.revision,active:true,roles,grants:[]},s.scope);assert.ok(r.ok,JSON.stringify(r));});
 return {ctx,people,props,pair,setRoles,asOwner,locked:()=>locked,reads:()=>monthReads,onLock:fn=>{onLock=fn;},pause:v=>{paused=v;},revoke:(r,id)=>asOwner(()=>ctx.wpFixedDeviceRevoke_(r.deviceId,id))};
}
const payload=id=>({employeeId:id,date:'2026-12-01',requestId:'journal-test-request',expectedRevision:1,tasks:[{project:'測試專案',category:'其他',title:'工作',status:'done',hours:2}],note:'測試',tomorrow:''});
const plain=v=>JSON.parse(JSON.stringify(v));
test('real monthly reader limits ordinary employee to own record and denies other target before monthly read',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;assert.equal(c.wpFixedJournalStatus_('jie',a.token).allowed,false);h.setRoles('a',['staff']);const s=c.wpFixedJournalStatus_('jie',a.token);
 assert.deepEqual(plain(s.canReadIds),['a']);assert.deepEqual(plain(s.canWriteIds),['a']);
 assert.deepEqual(plain(c.wpFixedJournalRead_('jie',a.token,s.scope,'2026-12',null).journals).map(x=>x.employeeId),['a']);
 const before=h.reads();assert.throws(()=>c.wpFixedJournalRead_('jie',a.token,s.scope,'2026-12','b'),/未授權/);assert.equal(h.reads(),before);
 assert.throws(()=>c.wpFixedJournalRead_('jie',a.token,'x','2026-12',null),/範圍/);
});
test('manager reads active company and prepares another employee journal with verified actor',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;h.setRoles('a',['operations-manager']);const s=c.wpFixedJournalStatus_('jie',a.token);
 assert.deepEqual(plain(s.canReadIds),['a','b']);assert.deepEqual(plain(c.wpFixedJournalRead_('jie',a.token,s.scope,'2026-12',null).journals).map(x=>x.employeeId),['a','b']);
 assert.throws(()=>c.wpFixedJournalRead_('jie',a.token,s.scope,'2026-12','c'),/未授權/);
 // Existing policy requires a target with active role membership for write.all.
 assert.throws(()=>c.wpFixedJournalWithWrite_('jie',a.token,s.scope,payload('b'),()=>assert.fail('unassigned target')),/未授權/);
 h.setRoles('b',['staff']);assert.deepEqual(plain(c.wpFixedJournalStatus_('jie',a.token).canWriteIds),['a','b']);
 const r=c.wpFixedJournalWithWrite_('jie',a.token,s.scope,payload('b'),(p,check)=>{assert.ok(h.locked());check();return {actor:p.actor,target:p.employeeId,title:p.validated.tasks[0].title};});
 assert.deepEqual(plain(r),{actor:'employee:a',target:'b',title:'工作'});assert.equal(h.locked(),false);
});
test('ordinary staff cannot write other person, malformed payload fails actual validation, lock-time revocation blocks callback',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;h.setRoles('a',['staff']);const s=c.wpFixedJournalStatus_('jie',a.token),never=()=>assert.fail('must not commit');
 assert.throws(()=>c.wpFixedJournalWithWrite_('jie',a.token,s.scope,payload('b'),never),/未授權/);
 assert.throws(()=>c.wpFixedJournalWithWrite_('jie',a.token,s.scope,{...payload('a'),tasks:[]},never),/工作項目/);
 h.pause(true);assert.throws(()=>c.wpFixedJournalWithWrite_('jie',a.token,s.scope,payload('a'),never),/維護/);h.pause(false);
 h.onLock(()=>{h.people[0].active=false;});assert.throws(()=>c.wpFixedJournalWithWrite_('jie',a.token,s.scope,payload('a'),never));assert.equal(h.locked(),false);
});
test('owner path explicit, invalid device or cross-company never falls back',()=>{
 const h=harness(),c=h.ctx,a=h.pair('a');h.setRoles('a',['staff']);const s=c.wpFixedJournalStatus_('jie',a.token);
 assert.equal(c.wpFixedJournalStatus_('jie',null).allowed,false);
 h.asOwner(()=>{assert.equal(c.wpFixedJournalStatus_('jie','bad').allowed,false);assert.equal(c.wpFixedJournalStatus_('dian',null).allowed,false);const o=c.wpFixedJournalStatus_('jie',null);assert.ok(o.allowed);assert.notEqual(o.scope,s.scope);const r=c.wpFixedJournalWithWrite_('jie',null,o.scope,payload('b'),p=>p.actor);assert.equal(r,'owner:'+owner);});
 h.revoke(a,'a');assert.equal(c.wpFixedJournalStatus_('jie',a.token).allowed,false);
});
