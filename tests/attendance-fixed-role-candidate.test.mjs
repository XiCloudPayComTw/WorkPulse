import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash,createHmac} from 'node:crypto';
import * as roles from '../candidates/permissions/fixed-role-server.mjs';
const source=['../apps-script/shared/SharedAccess.gs','../candidates/permissions/FixedPersonDevice.gs','../candidates/permissions/FixedPersonIdentity.gs','../candidates/permissions/FixedPersonRoleConsole.gs','../apps-script/journals/Simple.gs','../apps-script/attendance/Attendance.gs','../apps-script/attendance/FixedRoleCandidate.gs'].map(p=>readFileSync(new URL(p,import.meta.url),'utf8')).join('\n');
const vmRoles={...roles,createFixedPersonAuthorizer:o=>{const f=roles.createFixedPersonAuthorizer(o);return (t,r)=>f(t,JSON.parse(JSON.stringify(r)));}};
const owner='owner@example.test',code='C'.repeat(32);
function harness(){
 let active='',effective=owner,locked=false,count=0,paused=false,monthReads=0,onLock=null;
 const people=[{employeeId:'a',name:'員工 A',role:'staff',active:true},{employeeId:'b',name:'員工 B',role:'staff',active:true},{employeeId:'c',name:'離職 C',role:'staff',active:false}];
 const control={Employees:people,AttendanceSettings:people.map(p=>({employeeId:p.employeeId,month:'2026-12',monthlyWage:99999,expectedDays:22,revision:1})),Meta:[]};
 control.getSheetByName=n=>control[n];
 const month={Attendance:people.map((p,i)=>({attendanceId:'att'+i,date:'2026-12-01',employeeId:p.employeeId,revision:1,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,workedMinutes:480,overtimeMinutes:0,leaveType:'none',leaveMinutes:0,notes:'測試',overtimePay:999,updatedAt:'2026-12-01'}))};
 month.getSheetByName=n=>month[n];
 const props={WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:code,WORKPULSE_SESSION_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED:'true'};
 const ctx=vm.createContext({WorkPulseFixedRoles:vmRoles,WP_STATUS:['done','doing','blocked'],PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})},Utilities:{getUuid:()=>String(++count).padStart(32,'0'),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(onLock)onLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},wpUnified_:()=>true,wpConfig_:()=>({adminEmail:owner,sheetId:'control'}),wpController_:()=>control,wpRows_:s=>s,wpSheet_:(b,n)=>b[n],wpPlainText_:v=>String(v||''),wpActive_:v=>v===true,wpMonth_:v=>{if(!/^\d{4}-\d{2}$/.test(v))throw Error('month');return v;},wpDate_:v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v))throw Error('date');return v;},wpText_:(v,max)=>String(v||'').slice(0,max),wsCategories_:()=>['其他'],wpMonthFile_:(_,m,create)=>{assert.equal(create,false);monthReads++;return m==='2026-12'?month:null;},wpFieldPause_:()=>paused});
 vm.runInContext(source,ctx);
 const asOwner=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
 const pair=id=>{const g=ctx.wpAccessUnlock(code),r=ctx.wpFixedDeviceRequest_(id,g.token);asOwner(()=>ctx.wpFixedDeviceApprove_(r.deviceId,id));return r;};
 const setRoles=(id,roles,grants=[])=>asOwner(()=>{const s=ctx.wpFixedRoleConsoleRead_(),r=ctx.wpFixedRoleConsoleSave_({companyId:'jie',employeeId:id,expectedRevision:s.revision,requestId:'attendance-role-'+s.revision,active:true,roles,grants},s.scope);assert.ok(r.ok,JSON.stringify(r));});
 return {ctx,people,props,pair,setRoles,asOwner,locked:()=>locked,reads:()=>monthReads,onLock:fn=>{onLock=fn;},pause:v=>{paused=v;},revoke:(r,id)=>asOwner(()=>ctx.wpFixedDeviceRevoke_(r.deviceId,id))};
}
const payload=id=>({employeeId:id,date:'2026-12-01',requestId:'attendance-test-request',expectedRevision:1,dayType:'workday',startTime:'09:00',endTime:'19:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'測試',workedMinutes:999,overtimeMinutes:999});
const plain=v=>JSON.parse(JSON.stringify(v));
test('staff reads only own attendance, no salary leaves existing row or settings decoders',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;assert.equal(c.wpFixedAttendanceStatus_('jie',a.token).allowed,false);h.setRoles('a',['staff']);
 const s=c.wpFixedAttendanceStatus_('jie',a.token);assert.deepEqual(plain(s.canReadIds),['a']);assert.deepEqual(plain(s.canWriteIds),['a']);assert.deepEqual(plain(s.canExportIds),[]);assert.equal(s.canCalculate,false);
 const r=c.wpFixedAttendanceRead_('jie',a.token,s.scope,'2026-12','a');assert.equal(r.rows[0].employeeId,'a');assert.equal(r.expectedDays,22);assert.equal(r.rows[0].workedMinutes,480);assert.ok(!/monthlyWage|overtimePay|99999/.test(JSON.stringify(r)));
 const n=h.reads();assert.throws(()=>c.wpFixedAttendanceRead_('jie',a.token,s.scope,'2026-12','b'),/未授權/);assert.equal(h.reads(),n);
});
test('accountant can read company and calculate locally but cannot write or export without explicit grant',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;h.setRoles('a',['accountant']);let s=c.wpFixedAttendanceStatus_('jie',a.token);assert.deepEqual(plain(s.canReadIds),['a','b']);assert.deepEqual(plain(s.canWriteIds),[]);assert.deepEqual(plain(s.canExportIds),[]);assert.equal(s.canCalculate,true);assert.equal(s.canManageSettings,false);
 assert.equal(c.wpFixedAttendanceRead_('jie',a.token,s.scope,'2026-12','b').rows[0].employeeId,'b');assert.throws(()=>c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,payload('b'),()=>assert.fail()),/未授權/);
 h.setRoles('a',['accountant','staff'],['attendance.export.all']);s=c.wpFixedAttendanceStatus_('jie',a.token);assert.deepEqual(plain(s.canWriteIds),['a']);assert.deepEqual(plain(s.canExportIds),['a','b']);assert.equal(s.canCalculate,true);
});
test('manager requires active target membership; server recomputes worked and overtime, rejects money and invalid hours',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;h.setRoles('a',['operations-manager']);const s=c.wpFixedAttendanceStatus_('jie',a.token),never=()=>assert.fail('no commit');
 assert.throws(()=>c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,payload('b'),never),/未授權/);h.setRoles('b',['staff']);
 const r=c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,payload('b'),(p,check)=>{assert.ok(h.locked());check();return {actor:p.actor,target:p.employeeId,worked:p.validated.workedMinutes,extra:p.validated.overtimeMinutes};});assert.deepEqual(plain(r),{actor:'employee:a',target:'b',worked:540,extra:60});
 for(const k of ['monthlyWage','salary','overtimePay'])assert.throws(()=>c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,{...payload('b'),[k]:100},never),/禁止上傳/);
 assert.throws(()=>c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,{...payload('b'),endTime:'23:59'},never),/12 小時/);
 h.pause(true);assert.deepEqual(plain(c.wpFixedAttendanceStatus_('jie',a.token).canWriteIds),[]);assert.throws(()=>c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,payload('b'),never),/維護/);h.pause(false);
 h.onLock(()=>{h.people[0].active=false;});assert.throws(()=>c.wpFixedAttendanceWithWrite_('jie',a.token,s.scope,payload('b'),never));assert.equal(h.locked(),false);
});
test('explicit owner, scope, cross-company, revocation and no fallback',()=>{
 const h=harness(),a=h.pair('a'),c=h.ctx;h.setRoles('a',['staff']);const s=c.wpFixedAttendanceStatus_('jie',a.token);
 assert.equal(c.wpFixedAttendanceStatus_('jie',null).allowed,false);h.asOwner(()=>{assert.equal(c.wpFixedAttendanceStatus_('jie','bad').allowed,false);assert.equal(c.wpFixedAttendanceStatus_('dian',null).allowed,false);const o=c.wpFixedAttendanceStatus_('jie',null);assert.ok(o.allowed);assert.ok(o.canManageSettings);assert.notEqual(o.scope,s.scope);assert.throws(()=>c.wpFixedAttendanceRead_('jie',null,o.scope,'2026-12','c'),/未授權/);assert.equal(c.wpFixedAttendanceWithWrite_('jie',null,o.scope,payload('b'),p=>p.actor),'owner:'+owner);});
 h.revoke(a,'a');assert.equal(c.wpFixedAttendanceStatus_('jie',a.token).allowed,false);
});
