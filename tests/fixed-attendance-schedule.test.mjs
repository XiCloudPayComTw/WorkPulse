import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../apps-script/attendance/FixedScheduleCandidate.gs',import.meta.url),'utf8');
const attendance=readFileSync(new URL('../apps-script/attendance/Attendance.gs',import.meta.url),'utf8');
test('isolated schedule owner exact replay, staff denial and version conflict',()=>{
 let locked=false,active=true,raw=null,writes=0;
 const ctx=vm.createContext({wpFixedDeviceContext_:()=>({scope:'device',owner:'owner@example.test'}),wpFixedDeviceOwner_:()=>{if(!active)throw Error('owner');},wpFixedAttendanceLabResource_:()=>({month:'2026-12',books:[{month:'2026-12',id:'test-book'}]}),wpFixedAttendanceDigest_:()=> 'schedule-scope',wpFixedAttendanceContext_:()=>({scope:'scope'}),wpFixedDevicePerson_:v=>typeof v==='string'&&/^[a-z-]+$/.test(v),wpDate_:v=>v,wsBook_:()=>true,wpFieldPause_:()=>false,wsPeople_:()=>[{id:'test-a',name:'測試人員',active:true}],PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES'?'true':raw,setProperty:(k,v)=>{assert.ok(locked);raw=v;writes++;}})},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{locked=false;}})}});
 vm.runInContext(attendance+'\n'+source,ctx);
 const p={employeeId:'test-a',month:'2026-12',days:{'2026-12-01':'rest'},expectedRevision:0,requestId:'schedule-request-001'};
 assert.throws(()=>ctx.wpFixedLabAttendanceScheduleSave('staff','scope',p),/未確認/);
 assert.equal(ctx.wpFixedScheduleSave_(null,'scope',p).schedule.revision,1);
 assert.equal(ctx.wpFixedLabAttendanceScheduleSave(null,'scope',p).deduplicated,true);assert.equal(writes,1);
 assert.equal(JSON.parse(ctx.wpFixedScheduleMetaRows_()[0].value).days['2026-12-01'],'rest');
 assert.throws(()=>ctx.wpFixedLabAttendanceScheduleSave(null,'scope',{...p,days:{'2026-12-01':'workday'}}),/未確認/);
 assert.throws(()=>ctx.wpFixedLabAttendanceScheduleSave(null,'scope',{...p,requestId:'schedule-request-002'}),/未確認/);
 active=false;assert.throws(()=>ctx.wpFixedLabAttendanceScheduleSave(null,'scope',p),/未確認/);assert.equal(writes,1);assert.equal(locked,false);
});
