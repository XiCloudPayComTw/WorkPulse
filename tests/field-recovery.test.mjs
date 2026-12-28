import test from 'node:test';
import assert from 'node:assert/strict';
import {stageFieldPending,readFieldPending,removeFieldPending,fieldSave,retryFieldPending} from '../src/services/field-recovery.js';
import {saveAttendanceDraft,readAttendanceDraft,clearAttendanceDraft} from '../src/features/attendance/attendance-draft.js';
const db=()=>{const rows=new Map();return {getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,String(v)),removeItem:k=>rows.delete(k)};};
const payload=(extra={})=>({employeeId:'e1',date:'2026-11-26',expectedRevision:2,requestId:'request_12345678',dayType:'workday',startTime:'08:00',endTime:'17:00',...extra});
test('pending attendance is isolated and no salary fields survive',()=>{
 globalThis.sessionStorage=db();try{
 const a=payload({monthlyWage:50000,overtimePay:1000});stageFieldPending('wpAttendanceSave',a);
 assert.equal(readFieldPending()[0].payload.monthlyWage,undefined);assert.equal(readFieldPending()[0].payload.overtimePay,undefined);
 assert.throws(()=>stageFieldPending('wpAttendanceSave',payload({requestId:'request_99999999',startTime:'09:00'})),/待同步/);
 stageFieldPending('wpAttendanceSave',payload({employeeId:'e2',requestId:'request_22222222'}));assert.equal(readFieldPending().length,2);
 removeFieldPending(a.requestId);assert.equal(readFieldPending()[0].payload.employeeId,'e2');
 }finally{delete globalThis.sessionStorage;}
});
test('attendance drafts retain revision, not salary, and isolate person/date',()=>{
 const s=db(),d={...payload(),revision:2,monthlyWage:30000,notes:'現場'};
 assert.equal(saveAttendanceDraft(d,s),true);assert.equal(readAttendanceDraft('e1',d.date,s).revision,2);
 assert.equal(readAttendanceDraft('e1',d.date,s).monthlyWage,undefined);assert.equal(readAttendanceDraft('e2',d.date,s),null);
 assert.equal(readAttendanceDraft('e1','2026-11-25',s),null);clearAttendanceDraft('e1',d.date,s);assert.equal(readAttendanceDraft('e1',d.date,s),null);
});
test('explicit retry reuses original payload, clears only after acknowledgement',async()=>{
 globalThis.sessionStorage=db();const calls=[];
 globalThis.google={script:{run:{withSuccessHandler(fn){this.ok=fn;return this;},withFailureHandler(fn){this.fail=fn;return this;},wpAttendanceSave(arg){calls.push(arg);if(calls.length===1)this.fail({message:'network interrupted'});else this.ok({ok:true,row:{employeeId:arg.employeeId,date:arg.date,revision:3}});}}}};
 try{await assert.rejects(fieldSave('wpAttendanceSave',payload()),/network/);assert.equal(calls.length,1);assert.equal(readFieldPending().length,1);
 await assert.rejects(retryFieldPending(payload().requestId,'e2'),/找不到/);await retryFieldPending(payload().requestId,'e1');
 assert.deepEqual(calls[0],calls[1]);assert.equal(readFieldPending().length,0);}finally{delete globalThis.google;delete globalThis.sessionStorage;}
});
test('known conflict is retained, and never replayed automatically',async()=>{
 globalThis.sessionStorage=db();let calls=0;
 globalThis.google={script:{run:{withSuccessHandler(){return this;},withFailureHandler(fn){this.fail=fn;return this;},wpAttendanceSave(){calls++;this.fail({message:'CONFLICT: newer revision'});}}}};
 try{await assert.rejects(fieldSave('wpAttendanceSave',payload()),/CONFLICT/);assert.equal(readFieldPending()[0].status,'conflict');
 await assert.rejects(retryFieldPending(payload().requestId,'e1'),/版本衝突/);assert.equal(calls,1);}finally{delete globalThis.google;delete globalThis.sessionStorage;}
});

test('offline journal is staged without RPC, and reconnect does not auto-send',async()=>{
 const nav=Object.getOwnPropertyDescriptor(globalThis,'navigator');
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:false}});
 globalThis.sessionStorage=db();let calls=0;
 globalThis.google={script:{run:{withSuccessHandler(fn){this.ok=fn;return this;},withFailureHandler(){return this;},wpSharedSaveJournal(arg){calls++;this.ok({ok:true,journal:{date:arg.date,employeeId:arg.employeeId,revision:3}});}}}};
 try{
  const journal={employeeId:'e1',date:'2026-11-26',requestId:'journal_12345678',expectedRevision:2,tasks:[{category:'工務',description:'丈量'}]};
  await assert.rejects(fieldSave('wpSharedSaveJournal',journal),/離線/);
  assert.equal(calls,0);assert.equal(readFieldPending()[0].status,'offline');
  globalThis.navigator.onLine=true;
  assert.equal(calls,0);
  await retryFieldPending(journal.requestId,'e1');assert.equal(calls,1);assert.equal(readFieldPending().length,0);
 }finally{if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator;delete globalThis.google;delete globalThis.sessionStorage;}
});

test('wrong success revision stays pending as conflict instead of clearing original request',async()=>{
 globalThis.sessionStorage=db();let calls=0;
 globalThis.google={script:{run:{withSuccessHandler(fn){this.ok=fn;return this;},withFailureHandler(){return this;},wpAttendanceSave(arg){calls++;this.ok({ok:true,deduplicated:true,row:{employeeId:arg.employeeId,date:arg.date,revision:4}});}}}};
 try{await assert.rejects(fieldSave('wpAttendanceSave',payload()),/CONFLICT/);assert.equal(readFieldPending()[0].status,'conflict');assert.deepEqual(readFieldPending()[0].payload,payload());await assert.rejects(retryFieldPending(payload().requestId,'e1'),/版本衝突/);assert.equal(calls,1);}
 finally{delete globalThis.google;delete globalThis.sessionStorage;}
});

test('撤銷操作保留原請求，拒絕以一般儲存取代',()=>{
 globalThis.sessionStorage=db();try{
 const request={action:'revoke',employeeId:'e1',date:'2026-11-26',expectedRevision:2,requestId:'revoke_12345678'};
 stageFieldPending('wpAttendanceSave',request);
 assert.deepEqual(readFieldPending()[0].payload,request);
 assert.throws(()=>stageFieldPending('wpAttendanceSave',payload({requestId:request.requestId})),/待同步/);
 removeFieldPending(request.requestId);
 }finally{delete globalThis.sessionStorage;}
});

test('v0.41.7 空白出勤不進佇列；舊 GAS 必然拒絕的空白請求可由同人同日同版本合法請求取代',async()=>{
 globalThis.sessionStorage=db();let calls=0;
 const blank=payload({startTime:'',endTime:'',breakMinutes:0,leaveType:'none',leaveMinutes:0,workedMinutes:0,overtimeMinutes:0});
 const updated=payload({requestId:'request_98765432',startTime:'08:30',endTime:'17:30',breakMinutes:60,leaveMinutes:0});
 globalThis.google={script:{run:{withSuccessHandler(fn){this.ok=fn;return this;},withFailureHandler(fn){this.fail=fn;return this;},wpAttendanceSave(arg){calls++;this.ok({ok:true,row:{...arg,revision:3}});}}}};
 const seed=(status='uncertain',extra={})=>sessionStorage.setItem('workpulse:field-recovery:v1',JSON.stringify([{method:'wpAttendanceSave',payload:{...blank,...extra},status},{method:'wpAttendanceSave',payload:payload({employeeId:'e2',requestId:'request_22222222'}),status:'uncertain'}]));
 try{
  await assert.rejects(fieldSave('wpAttendanceSave',blank),/請填寫/);assert.equal(calls,0);assert.equal(readFieldPending().length,0);
  seed();await assert.rejects(fieldSave('wpAttendanceSave',{...updated,expectedRevision:3}),/待同步/);assert.equal(calls,0);
  seed('conflict');await assert.rejects(fieldSave('wpAttendanceSave',updated),/版本衝突/);assert.equal(calls,0);
  seed('uncertain',{startTime:'08:30',endTime:'17:30',workedMinutes:480});await assert.rejects(fieldSave('wpAttendanceSave',updated),/待同步/);
  seed();const result=await fieldSave('wpAttendanceSave',updated);assert.equal(result.row.revision,3);assert.equal(calls,1);assert.deepEqual(readFieldPending().map(x=>x.payload.employeeId),['e2']);
 }finally{delete globalThis.google;delete globalThis.sessionStorage;}
});
