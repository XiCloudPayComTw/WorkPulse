// Execute the exact combined artifact, not a stubbed authorization or journal writer.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile} from 'node:fs/promises';
import {createHmac,createHash,randomUUID} from 'node:crypto';
const dir='artifacts/fixed-person-attendance-lab/',code=await readFile(dir+'Code.gs','utf8');
const owner='owner@example.test',secret='C'.repeat(32),ns='b'.repeat(32),bookId='test-attendance-book';
const props={WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:secret,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:true}]),WP_FIXED_LAB_ATTENDANCE_ENABLED:'true',WP_FIXED_LAB_ATTENDANCE_BOOK:bookId,WP_FIXED_LAB_ATTENDANCE_MONTH:'2026-12',WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE:ns};
let active='',locked=false,opens=0,writes=0,lose=false,denyLock=null;
const data={LabGuard:[['workpulse:jie:attendance:fixed-role:v1:'+ns+':2026-12']]};
const names=['LabGuard','Attendance','Requests','Audit','FixedAttendanceRequests'];
const sheets=names.map((name,id)=>({getName:()=>name,getSheetId:()=>id,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(''))})}));
const book={getId:()=>bookId,getSheets:()=>sheets,getSheetByName:n=>sheets.find(x=>x.getName()===n)};
const books=new Map([[bookId,book]]);
function extraBook(id,month,source){const copy=JSON.parse(JSON.stringify(source));copy.LabGuard[0][0]='workpulse:jie:attendance:fixed-role:v1:'+ns+':'+month;
 const ss=names.map((name,index)=>({getName:()=>name,getSheetId:()=>index,getLastRow:()=>copy[name].length,getLastColumn:()=>copy[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>copy[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(''))})}));
 books.set(id,{getId:()=>id,getSheets:()=>ss,getSheetByName:n=>ss.find(x=>x.getName()===n)});return copy;}
const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(denyLock)denyLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},SpreadsheetApp:{openById:id=>{assert.ok(books.has(id),'unconfigured book');opens++;return books.get(id);}},Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
 assert.ok(locked);assert.equal(id,bookId);assert.equal(batch.requests.length,4);
 const next=JSON.parse(JSON.stringify(data));
 for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId],rows=a.rows.map(r=>r.values.map(c=>{assert.ok(!('formulaValue' in c.userEnteredValue));return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];}
 Object.assign(data,next);writes++;if(lose)throw Error('lost');
}}}});
vm.runInContext(code,ctx);
for(const name of names.slice(1))data[name]=[Array.from(name==='FixedAttendanceRequests'?ctx.WP_FIXED_ATTENDANCE_INDEX_HEADERS_:ctx.WP_HEADERS[name])];
const own=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
function pair(id){const g=ctx.wpFixedLabUnlock(secret),p=ctx.wpFixedLabPair(id,g.token);own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabApprove(p.deviceId,id,s.scope).ok);});return p.token;}
function role(id,roles,grants=[]){own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabSave({companyId:'jie',employeeId:id,active:true,roles,grants,expectedRevision:s.revision,requestId:'attendance-lab-role-'+s.revision},s.scope).ok);});}
const status=t=>ctx.wpFixedLabAttendanceStatus(t),read=(t,s,target,m='2026-12')=>ctx.wpFixedLabAttendanceRead(t,s,m,target),save=(t,s,p)=>ctx.wpFixedLabAttendanceSave(t,s,p);
const payload=(id,requestId,revision=0)=>({employeeId:id,date:'2026-12-01',requestId,expectedRevision:revision,dayType:'workday',startTime:'09:00',endTime:'19:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'測試出勤',workedMinutes:999,overtimeMinutes:999});
assert.equal(status(null).allowed,false);assert.equal(status('invalid').allowed,false);assert.equal(opens,0);
const a=pair('test-a'),b=pair('test-b');assert.equal(status(a).allowed,false);role('test-a',['staff']);role('test-b',['accountant']);
let sa=status(a),sb=status(b);assert.deepEqual(Array.from(sa.canReadIds),['test-a']);assert.deepEqual(Array.from(sa.canWriteIds),['test-a']);assert.equal(sa.people.length,1);assert.notEqual(sa.scope,sb.scope);assert.equal(opens,0);
assert.deepEqual(Array.from(sb.canReadIds),['test-a','test-b']);assert.equal(sb.canWriteIds.length,0);assert.equal(sb.canCalculate,true);assert.equal(sb.canExportIds.length,0);assert.equal(sb.exportEnabled,true);assert.equal(sb.settingsEnabled,false);
assert.throws(()=>read(a,sa.scope,'test-b'));assert.throws(()=>save(a,sa.scope,payload('test-b','attendance-lab-001')));assert.equal(opens,0);
const first=payload('test-a','attendance-lab-001'),r=save(a,sa.scope,first);assert.equal(r.row.revision,1);assert.equal(r.row.workedMinutes,540);assert.equal(r.row.overtimeMinutes,60);assert.equal(data.Attendance[1][11],'');
const ownRead=read(a,sa.scope,'test-a');assert.equal(ownRead.rows.length,1);assert.equal(ownRead.expectedDays,22);assert.equal(ownRead.schedule.revision,0);assert.ok(!/monthlyWage|overtimePay/.test(JSON.stringify(ownRead)));
assert.equal(read(b,sb.scope,'test-a').rows.length,1);
 const criteria={employeeId:'test-a',startDate:'2026-12-01',endDate:'2026-12-02'};
 assert.throws(()=>ctx.wpFixedLabAttendanceExport(b,sb.scope,criteria));
 role('test-b',['accountant'],['attendance.export.all']);sb=status(b);
 const exported=ctx.wpFixedLabAttendanceExport(b,sb.scope,criteria);assert.equal(exported.rows.length,1);assert.ok(!/monthlyWage|overtimePay/.test(JSON.stringify(exported)));
 assert.throws(()=>ctx.wpFixedLabAttendanceExport(b,sb.scope,{...criteria,startDate:'2026-11-30'}));assert.throws(()=>ctx.wpFixedLabAttendanceExport(b,sb.scope,{...criteria,monthlyWage:100}));
assert.throws(()=>save(b,sb.scope,payload('test-a','attendance-lab-002',1)));
role('test-b',['operations-manager']);sb=status(b);assert.equal(sb.canWriteIds.length,2);
const second=payload('test-a','attendance-lab-002',1);lose=true;assert.throws(()=>save(b,sb.scope,second));lose=false;assert.equal(save(b,sb.scope,second).deduplicated,true);assert.equal(writes,2);assert.equal(data.Audit[2][2],'employee:test-b');assert.equal(data.Attendance[1][2],'test-a');
assert.throws(()=>save(a,sa.scope,second));assert.throws(()=>save(b,sb.scope,{...second,notes:'changed'}));assert.throws(()=>save(b,sb.scope,{...payload('test-a','attendance-lab-003',2),monthlyWage:999}));assert.equal(writes,2);
assert.throws(()=>read(b,sb.scope,'test-a','2026-11'));props.WP_FIXED_LAB_ATTENDANCE_PAUSED='true';assert.equal(status(b).canWriteIds.length,0);assert.throws(()=>save(b,sb.scope,payload('test-a','attendance-lab-003',2)));delete props.WP_FIXED_LAB_ATTENDANCE_PAUSED;
const oldScope=sb.scope;props.WP_FIXED_LAB_ATTENDANCE_BOOK='another-test-book';assert.notEqual(status(b).scope,oldScope);assert.throws(()=>read(b,oldScope,'test-a'));props.WP_FIXED_LAB_ATTENDANCE_BOOK=bookId;
own(()=>{assert.equal(status('bad').allowed,false);const s=status(null);assert.ok(s.allowed);assert.equal(s.canManageSettings,true);assert.equal(read(null,s.scope,'test-a').rows.length,1);const d=ctx.wpFixedLabRead();const device=d.devices.find(x=>x.employeeId==='test-b');assert.ok(ctx.wpFixedLabRevoke(device.deviceId,device.employeeId,d.scope).ok);});
assert.equal(status(b).allowed,false);assert.throws(()=>save(b,sb.scope,payload('test-a','attendance-lab-003',2)));
 props.WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES='true';
 own(()=>{const o=status(null),p={employeeId:'test-a',month:'2026-12',days:{'2026-12-02':'rest'},expectedRevision:0,requestId:'lab-schedule-001'};
 assert.equal(o.scheduleEnabled,true);assert.throws(()=>ctx.wpFixedLabAttendanceScheduleSave(a,sa.scope,p));assert.equal(ctx.wpFixedLabAttendanceScheduleSave(null,o.scope,p).schedule.revision,1);assert.equal(ctx.wpFixedLabAttendanceScheduleSave(null,o.scope,p).deduplicated,true);});
 assert.equal(read(a,sa.scope,'test-a').schedule.days['2026-12-02'],'rest');assert.equal(writes,2);assert.equal(writes,2);assert.equal(locked,false);
// A second workbook is explicitly configured; old scope cannot cross resource changes.
// Verify actual owner audit endpoint and the explicit denial hook.
assert.throws(()=>ctx.wpFixedLabAttendanceAudit(a,sa.scope,'2026-12'));
assert.throws(()=>ctx.wpFixedLabAttendanceAudit(null,sa.scope,'2026-12'));
own(()=>{const o=status(null),r=ctx.wpFixedLabAttendanceAudit(null,o.scope,'2026-12');
 assert.equal(r.records.length,2);assert.equal(r.records[1].actor,'employee:test-b');assert.equal(r.records[1].targetEmployeeId,'test-a');
 assert.ok(r.denials.length>=2);assert.ok(r.denials.every(x=>x.outcome==='denied'));assert.ok(r.denials.some(x=>x.actor==='employee:test-a'&&x.operation==='read'));
 assert.ok(!/monthlyWage|overtimePay|digest|token|note/.test(JSON.stringify(r)));
 const old=r.denials.length;const oldActive=active;active='';try{assert.throws(()=>read(a,'bad-scope','test-b'));}finally{active=oldActive;}
 assert.equal(ctx.wpFixedLabAttendanceAudit(null,o.scope,'2026-12').denials.length,old);
});
const extra=extraBook('test-attendance-jan','2027-01',data);extra.Attendance[1][0]='jan-attendance';extra.Attendance[1][1]='2027-01-01';
props.WP_FIXED_LAB_ATTENDANCE_EXTRA_BOOKS=JSON.stringify([{month:'2027-01',id:'test-attendance-jan'}]);
assert.throws(()=>read(a,sa.scope,'test-a'));
// A resource change must not silently discard existing schedule state.
const newScope=status(a).scope;assert.throws(()=>read(a,newScope,'test-a','2027-01'));
delete props.WP_FIXED_LAB_ATTENDANCE_SCHEDULE_V1; // test-only fresh resource scope
own(()=>{const o=status(null);assert.deepEqual(Array.from(o.rangeMonths),['2026-12','2027-01']);
 const r=ctx.wpFixedLabAttendanceExport(null,o.scope,{employeeId:'test-a',startDate:'2026-12-01',endDate:'2027-01-01'});
 assert.deepEqual(Array.from(r.rows,x=>x.date),['2026-12-01','2027-01-01']);
 assert.throws(()=>ctx.wpFixedLabAttendanceExport(null,o.scope,{employeeId:'test-a',startDate:'2026-11-30',endDate:'2027-01-01'}));
 extra.LabGuard[0][0]='wrong';assert.throws(()=>ctx.wpFixedLabAttendanceExport(null,o.scope,{employeeId:'test-a',startDate:'2026-12-01',endDate:'2027-01-01'}));
});delete props.WP_FIXED_LAB_ATTENDANCE_EXTRA_BOOKS;
data.Attendance[1][11]=100;assert.throws(()=>read(a,sa.scope,'test-a'));data.Attendance[1][11]='';
data.LabGuard[0][0]='wrong';assert.throws(()=>read(a,sa.scope,'test-a'));assert.equal(writes,2);
await writeFile(dir+'rpc-report.json',JSON.stringify({syntheticGas:true,actualBundle:true,verifiedTransactions:writes,passed:true},null,2));
console.log('Fixed-person attendance actual bundle RPC: read, write, payroll boundary, replay, revoke passed (synthetic GAS/Sheets)');
