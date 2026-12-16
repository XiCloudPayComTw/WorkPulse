import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixedAttendanceTransport,createFixedAttendanceRecovery} from '../candidates/attendance/fixed-attendance-transport.mjs';
const token='v3.'+'a'.repeat(32)+'.'+'b'.repeat(43),scope='a'.repeat(64),month='2026-12';
const p={employeeId:'a',date:'2026-12-01',requestId:'attendance-test-001',expectedRevision:0,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:''};
const cap={companyId:'jie',mode:'isolated-attendance-lab',allowed:true,scope,month,employeeId:'a',people:[{id:'a',name:'A'}],canReadIds:['a'],canWriteIds:['a'],canExportIds:[],canCalculate:false,canManageSettings:false,exportEnabled:true,settingsEnabled:false};
const {requestId,expectedRevision,...record}=p;
const response={ok:true,scope,deduplicated:false,row:{...record,id:'attendance-1',revision:1,updatedAt:'2026-12-01',workedMinutes:480,overtimeMinutes:0}};
function harness(){
 let current=token,ok,fail,lose=false,status=cap,reply=response,held=false;const calls=[],map=new Map();
 const runner={withSuccessHandler(fn){ok=fn;return this;},withFailureHandler(fn){fail=fn;return this;}};
 runner.wpFixedLabAttendanceStatus=(...args)=>{calls.push(['status',...args]);ok(status);};
 runner.wpFixedLabAttendanceRead=(...args)=>{calls.push(['read',...args]);ok({companyId:'jie',scope,month,employeeId:args[3],rows:[],expectedDays:22,schedule:{days:{},revision:0}});};
 runner.wpFixedLabAttendanceExport=(...args)=>{calls.push(['export',...args]);const q=args[2];ok({companyId:'jie',scope,month,...q,rows:[response.row]});};
 runner.wpFixedLabAttendanceSave=(...args)=>{calls.push(['save',...args]);lose?fail():ok(reply);};
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const locks={request:async(k,options,fn)=>{if(held)return fn(null);held=true;try{return await fn({});}finally{held=false;}}};
 return {runner,read:()=>current,calls,storage,locks,map,credential:v=>{current=v;},status:v=>{status=v;},reply:v=>{reply=v;},lose:v=>{lose=v;}};
}
test('fixed attendance transport binds credential and scope; denies other target and changed token',async()=>{
 const h=harness(),t=createFixedAttendanceTransport(h.runner,{readCredential:h.read});await t.connect();await t.read('a');await t.save(p);
 assert.deepEqual(h.calls,[['status',token],['read',token,scope,month,'a'],['save',token,scope,p]]);
 await assert.rejects(t.read('b'),/未授權/);h.credential(null);await assert.rejects(t.read('a'),/未確認/);assert.equal(h.calls.length,3);
 assert.throws(()=>createFixedAttendanceTransport(h.runner,{readCredential:h.read}),/核定/);
});
test('unknown commit retained across reload; manual exact replay clears only confirmed response',async()=>{
 const h=harness(),t=createFixedAttendanceTransport(h.runner,{readCredential:h.read});await t.connect();
 const make=()=>createFixedAttendanceRecovery({storage:h.storage,locks:h.locks,scope,transport:t}),a=make();h.lose(true);
 await assert.rejects(a.submit(p));const b=make();assert.deepEqual(b.load(),p);assert.equal(h.calls.length,2);
 await assert.rejects(b.submit({...p,notes:'changed'}),/已有/);h.lose(false);h.reply({...response,scope:'f'.repeat(64)});
 await assert.rejects(b.retry());assert.deepEqual(b.load(),p);h.reply({...response,deduplicated:true});assert.equal((await b.retry()).deduplicated,true);assert.equal(b.load(),null);
 assert.deepEqual(h.calls.slice(1).map(x=>x[3]),[p,p,p]);
});
test('readonly and explicit owner are independent; failed persistence sends nothing',async()=>{
 const h=harness();h.status({...cap,canWriteIds:[]});const t=createFixedAttendanceTransport(h.runner,{readCredential:h.read});await t.connect();await assert.rejects(t.save(p),/未授權/);
 h.status({...cap,employeeId:null,canManageSettings:true});const o=createFixedAttendanceTransport(h.runner,{owner:true,readCredential:h.read});await o.connect();assert.deepEqual(h.calls.at(-1),['status',null]);
 const r=createFixedAttendanceRecovery({storage:{getItem:()=>null,setItem:()=>{}},locks:h.locks,scope,transport:o});await assert.rejects(r.submit(p),/持久儲存/);assert.equal(h.calls.length,2);
});
test('salary payload and malformed row cannot be accepted',async()=>{
 const h=harness(),t=createFixedAttendanceTransport(h.runner,{readCredential:h.read});await t.connect();
 await assert.rejects(t.save({...p,monthlyWage:30000}),/格式/);assert.equal(h.calls.length,1);
 h.reply({...response,row:{...response.row,overtimePay:100}});await assert.rejects(t.save(p),/未確認/);
 h.reply({...response,row:{...response.row,workedMinutes:999}});await assert.rejects(t.save(p),/未確認/);
});

test('explicit export requires a fresh permitted target and validates returned date range',async()=>{
 const h=harness(),t=createFixedAttendanceTransport(h.runner,{readCredential:h.read});await t.connect();await assert.rejects(t.exportRows('a','2026-12-01','2026-12-02'),/未授權/);
 h.status({...cap,canExportIds:['a']});await t.connect();assert.equal((await t.exportRows('a','2026-12-01','2026-12-02')).rows.length,1);
 await assert.rejects(t.exportRows('a','2026-12-02','2026-12-03'),/未確認/);
});
