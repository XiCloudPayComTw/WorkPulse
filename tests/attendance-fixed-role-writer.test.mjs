import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const source=readFileSync(new URL('../apps-script/attendance/FixedRoleWriterCandidate.gs',import.meta.url),'utf8');
const simple=readFileSync(new URL('../apps-script/attendance/Attendance.gs',import.meta.url),'utf8');
const headers={Attendance:['attendanceId','date','employeeId','dayType','startTime','endTime','breakMinutes','workedMinutes','overtimeMinutes','leaveType','leaveMinutes','overtimePay','notes','revision','updatedAt','requestId'],Requests:['requestId','actorEmail','journalId','revision','createdAt'],Audit:['auditId','occurredAt','actorEmail','action','journalId','revision','requestId'],FixedAttendanceRequests:['requestId','actor','employeeId','date','attendanceId','revision','digest']};
function harness(){
 const ns='a'.repeat(32),data=Object.fromEntries(Object.entries(headers).map(([n,h])=>[n,[h.slice()]]));
 data.LabGuard=[['workpulse:jie:attendance:fixed-role:v1:'+ns+':2026-12']];
 const props={WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE:ns};
 let locked=false,actor='employee:a',count=0,lose=false,fail=false,calls=0,checks=0,denyAt=Infinity,formula=false;
 const names=Object.keys(data),control={};
 const sheets=names.map((name,id)=>({getName:()=>name,getSheetId:()=>id,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(formula?'=bad':''))})}));
 const book={getId:()=> 'test-month',getSheets:()=>sheets,getSheetByName:n=>sheets.find(s=>s.getName()===n)};
 const ctx=vm.createContext({WP_HEADERS:headers,PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null})},wpConfig_:()=>({sheetId:'control'}),wpMonthFile_:(_,m,create)=>{assert.equal(create,false);return m==='2026-12'?book:null;},wpSheet_:(b,n)=>b.getSheetByName(n),wpRows_:s=>data[s.getName()].slice(1).map((row,i)=>Object.assign({__row:i+2},Object.fromEntries(data[s.getName()][0].map((k,j)=>[k,row[j]])))),wpPlainText_:v=>String(v??'').replace(/^'(?=[=+@-])/,''),
 wpFixedDevicePerson_:v=>typeof v==='string'&&/^[A-Za-z0-9_-]+$/.test(v),wpDate_:v=>v,wpText_:v=>/^[=+@-]/.test(String(v))?"'"+v:String(v),Utilities:{getUuid:()=>String(++count).padStart(32,'0'),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},
 wpFixedAttendanceWithWrite_:(_,t,s,p,commit)=>{assert.equal(locked,false);locked=true;checks=0;try{const check=()=>{assert.ok(locked);if(++checks>=denyAt)throw Error('revoked');return control;};return commit({actor,control,validated:p},check);}finally{locked=false;}},
 Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
  assert.ok(locked);assert.equal(id,book.getId());calls++;if(fail)throw Error('atomic reject');
  const next=JSON.parse(JSON.stringify(data));assert.equal(batch.requests.length,4);
  for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId];
   const rows=a.rows.map(r=>r.values.map(c=>{assert.equal('formulaValue' in c.userEnteredValue,false);return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));
   if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];
  }
  Object.assign(data,next);if(lose)throw Error('lost');
 }}}});
 vm.runInContext(simple+'\n'+source,ctx);
 return {data,props,save:p=>ctx.wpFixedAttendanceSave_('jie','test','scope',p),actor:v=>{actor=v;},lose:v=>{lose=v;},fail:v=>{fail=v;},formula:v=>{formula=v;},denyAt:v=>{denyAt=v;},calls:()=>calls,locked:()=>locked};
}
const payload=(rev=0,id='fixed-attendance-001')=>({employeeId:'b',date:'2026-12-01',requestId:id,expectedRevision:rev,dayType:'workday',startTime:'09:00',endTime:'19:00',breakMinutes:60,workedMinutes:540,overtimeMinutes:60,leaveType:'none',leaveMinutes:0,notes:"'=1+1"});
test('atomic attendance preserves historical target, separates actor, leaves pay blank and verifies exact replay',()=>{
 const h=harness(),p=payload(),r=h.save(p);
 assert.equal(r.row.employeeId,'b');assert.equal(r.row.revision,1);assert.equal(r.row.notes,'=1+1');assert.equal(r.row.workedMinutes,540);
 assert.equal('overtimePay' in r.row,false);assert.equal(h.data.Attendance[1][11],'');assert.equal(h.data.Requests[1][1],'attendance:b');assert.equal(h.data.Audit[1][2],'employee:a');assert.equal(h.data.FixedAttendanceRequests[1][1],'employee:a');
 assert.equal(h.save(p).deduplicated,true);assert.equal(h.calls(),1);
 assert.throws(()=>h.save({...p,notes:'changed'}),/內容不符/);
 h.actor('employee:b');assert.throws(()=>h.save(p),/人員/);h.actor('employee:a');
 assert.equal(h.save(payload(1,'fixed-attendance-002')).row.revision,2);assert.equal(h.data.Attendance.length,2);assert.equal(h.data.Audit[2][3],'attendance.updated');assert.throws(()=>h.save(p),/後續/);
});
test('unknown committed response exact replay; rejected batch has no partial rows',()=>{
 const h=harness(),p=payload();h.fail(true);assert.throws(()=>h.save(p),/atomic reject/);assert.ok(Object.values(h.data).every(rows=>rows.length===1));h.fail(false);h.lose(true);assert.throws(()=>h.save(p),/lost/);h.lose(false);assert.equal(h.save(p).deduplicated,true);assert.equal(h.calls(),2);assert.equal(h.data.Attendance.length,2);assert.equal(h.locked(),false);
});
test('isolation and late revocation block mutation',()=>{
 const h=harness(),p=payload();h.props.WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES='false';assert.throws(()=>h.save(p),/隔離/);h.props.WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES='true';h.formula(true);assert.throws(()=>h.save(p),/標記|公式/);h.formula(false);h.denyAt(2);assert.throws(()=>h.save(p),/revoked/);assert.equal(h.calls(),0);assert.equal(h.locked(),false);
});
test('legacy collision, missing audit and altered persisted content fail closed',()=>{
 const h=harness(),p=payload();h.data.Requests.push([p.requestId,'attendance:b','old',1,'2026-12-01']);assert.throws(()=>h.save(p),/人工核對/);h.data.Requests.pop();h.save(p);const audit=h.data.Audit.pop();assert.throws(()=>h.save(p),/稽核/);h.data.Audit.push(audit);h.data.Attendance[1][12]='altered';assert.throws(()=>h.save(p),/資料不一致/);assert.equal(h.calls(),1);
});
