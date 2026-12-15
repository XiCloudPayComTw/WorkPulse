// Execute the exact combined artifact, not a stubbed authorization or journal writer.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,writeFile} from 'node:fs/promises';
import {createHmac,createHash,randomUUID} from 'node:crypto';
const dir='artifacts/fixed-person-jie-portal-lab/',code=await readFile(dir+'Code.gs','utf8');
const owner='owner@example.test',secret='C'.repeat(32),ns='b'.repeat(32),bookId='test-attendance-book';
const props={WP_FIXED_LAB_ENABLED:'true',WP_FIXED_LAB_OWNER:owner,WP_FIXED_LAB_NAMESPACE:'a'.repeat(32),WP_FIXED_LAB_ACCESS_MODE:'shared-code',WP_FIXED_LAB_ACCESS_CODE:secret,WP_FIXED_LAB_SIGNING_KEY:'K'.repeat(48),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_LAB_ROSTER:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:true}]),WP_FIXED_LAB_ATTENDANCE_ENABLED:'true',WP_FIXED_LAB_ATTENDANCE_BOOK:bookId,WP_FIXED_LAB_ATTENDANCE_MONTH:'2026-12',WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE:ns};
let active='',locked=false,opens=0,writes=0,lose=false,denyLock=null;
Object.assign(props,{WP_FIXED_LAB_JOURNAL_ENABLED:'true',WP_FIXED_LAB_JOURNAL_BOOK:'test-journal-book',WP_FIXED_LAB_JOURNAL_MONTH:'2026-12',WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:ns,WP_FIXED_LAB_ARTWORK_ENABLED:'true',WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'test-artwork-book',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns,WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'true'});
const core=await readFile('apps-script/shared/Core.gs','utf8'),hctx=vm.createContext({});vm.runInContext(core.slice(core.indexOf('var WP_HEADERS='),core.indexOf('var WP_CATEGORIES=')),hctx);
const books=new Map(),stores=new Map();
function book(id,module,names){
 const data={LabGuard:[['workpulse:jie:'+module+':fixed-role:v1:'+ns+(module==='artwork'?'':':2026-12')]]};
 for(const n of names.slice(1))data[n]=[Array.from(hctx.WP_HEADERS[n]|| (n==='ArtworkEvents'?['workpulse:jie:artwork:events:v1']:['requestId','actor','employeeId','date',module==='journal'?'journalId':'attendanceId','revision','digest']))];
 const sheets=names.map((name,index)=>({getName:()=>name,getSheetId:()=>index,getLastRow:()=>data[name].length,getLastColumn:()=>data[name][0].length,getRange:(r,c,n,w)=>({getValues:()=>data[name].slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),getFormulas:()=>Array.from({length:n},()=>Array(w).fill(''))}),appendRow:r=>{assert.ok(locked);data[name].push(r);}}));
 books.set(id,{getId:()=>id,getSheets:()=>sheets,getSheetByName:n=>sheets.find(x=>x.getName()===n)});stores.set(id,{data,names});return data;
}
const attendance=book(bookId,'attendance',['LabGuard','Attendance','Requests','Audit','FixedAttendanceRequests']);
const journal=book('test-journal-book','journal',['LabGuard','Journals','Tasks','Requests','Audit','FixedJournalRequests']);
book('test-artwork-book','artwork',['LabGuard','ArtworkEvents']);
let singleReads=0,bulkReads=0;
const perfLogs=[];
const ctx=vm.createContext({console:{log:s=>perfLogs.push(s)},PropertiesService:{getScriptProperties:()=>({getProperty:k=>{singleReads++;return props[k]??null;},getProperties:()=>{bulkReads++;return {...props};},setProperty:(k,v)=>{assert.ok(locked);props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>owner})},Utilities:{getUuid:randomUUID,base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_,v)=>Array.from(createHash('sha256').update(v).digest())},LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;if(denyLock)denyLock();},tryLock:()=>{if(locked)return false;locked=true;return true;},releaseLock:()=>{assert.ok(locked);locked=false;}})},SpreadsheetApp:{openById:id=>{assert.ok(books.has(id),'unconfigured book');opens++;return books.get(id);},flush:()=>{}},Sheets:{Spreadsheets:{batchUpdate:(batch,id)=>{
 assert.ok(locked);const {data,names}=stores.get(id);assert.equal(batch.requests.length,id===bookId?4:5);
 const next=JSON.parse(JSON.stringify(data));
 for(const op of batch.requests){const a=op.appendCells||op.updateCells,n=names[op.appendCells?a.sheetId:a.start.sheetId],rows=a.rows.map(r=>r.values.map(c=>{assert.ok(!('formulaValue' in c.userEnteredValue));return c.userEnteredValue.stringValue??c.userEnteredValue.numberValue;}));if(op.appendCells)next[n].push(...rows);else next[n][a.start.rowIndex]=rows[0];}
 Object.assign(data,next);writes++;
}}}});
vm.runInContext(code,ctx);
const own=fn=>{const prior=active;active=owner;try{return fn();}finally{active=prior;}};
function pair(id){const g=ctx.wpFixedLabUnlock(secret),p=ctx.wpFixedLabPair(id,g.token);own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabApprove(p.deviceId,id,s.scope).ok);});return p.token;}
function role(id,roles,grants=[]){own(()=>{const s=ctx.wpFixedLabRead();assert.ok(ctx.wpFixedLabSave({companyId:'jie',employeeId:id,active:true,roles,grants,expectedRevision:s.revision,requestId:'attendance-lab-role-'+s.revision},s.scope).ok);});}
const portal=t=>ctx.wpFixedLabPortalStatus(t),allowed=t=>Array.from(portal(t).grants.filter(g=>g.allowed),g=>g.service).sort();
assert.equal(portal(null).allowed,false);assert.equal(portal('invalid').allowed,false);
assert.equal(ctx.wpFixedLabPortalReadiness(null).ready,false);
own(()=>{assert.equal(ctx.wpFixedLabPortalReadiness(null).reason,'test-writes-not-disabled');
 const flags=['WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES','WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES','WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES','WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED'],prior=flags.map(k=>props[k]);
 flags.forEach(k=>props[k]='false');try{
  singleReads=bulkReads=0;const r=ctx.wpFixedLabPortalReadiness(null);assert.equal(r.ready,true);assert.equal(singleReads,0);assert.equal(bulkReads,2);assert.equal(r.journalBooks,1);assert.equal(r.attendanceBooks,1);assert.equal(r.artworkBooks,1);assert.equal(writes,0);
  assert.equal(ctx.wpFixedLabPortalReadiness('invalid').ready,false);
  const old=props.WORKPULSE_ARTWORK_SHEET_ID;props.WORKPULSE_ARTWORK_SHEET_ID=bookId;assert.equal(ctx.wpFixedLabPortalReadiness(null).reason,'overlapping-test-resources');props.WORKPULSE_ARTWORK_SHEET_ID=old;
 }finally{flags.forEach((k,i)=>{if(prior[i]===undefined)delete props[k];else props[k]=prior[i];});}
});
own(()=>{singleReads=bulkReads=0;assert.equal(ctx.wpFixedLabRead().ok,true);assert.equal(singleReads,0);assert.equal(bulkReads,2);assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);});
assert.equal(ctx.wpFixedLabRead().ok,false);
const a=pair('test-a');assert.deepEqual(allowed(a),[]);
role('test-a',['staff']);singleReads=bulkReads=0;assert.deepEqual(allowed(a),['attendance','journal-read','journal-write']);assert.equal(singleReads,0);assert.equal(bulkReads,2);
denyLock=()=>{props.WP_FIXED_LAB_JOURNAL_PAUSED='true';};assert.equal(portal(a).allowed,false);denyLock=null;delete props.WP_FIXED_LAB_JOURNAL_PAUSED;
assert.deepEqual(allowed(a),['attendance','journal-read','journal-write']);assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);
const targeted=ctx.wpFixedLabPortalStatus(a,'attendance');assert.equal(targeted.allowed,true);assert.equal(targeted.grants.length,1);assert.equal(targeted.grants[0].service,'attendance');assert.equal(targeted.grants[0].allowed,true);
const targetedLog=JSON.parse(perfLogs.at(-1).slice(8));assert.ok(Object.hasOwn(targetedLog.stepsMs,'attendance-status'));assert.ok(!Object.hasOwn(targetedLog.stepsMs,'journal-status'));assert.ok(!Object.hasOwn(targetedLog.stepsMs,'artwork-status'));assert.ok(!Object.hasOwn(targetedLog.stepsMs,'report-status'));
assert.equal(ctx.wpFixedLabPortalStatus(a,'permissions').grants[0].allowed,false);
assert.equal(ctx.wpFixedLabPortalStatus(a,'unknown').allowed,false);
own(()=>{assert.equal(ctx.wpFixedLabPortalStatus(null,'permissions').grants[0].allowed,true);});
const j=ctx.wpFixedLabJournalStatus(a),at=ctx.wpFixedLabAttendanceStatus(a);
assert.notEqual(j.scope,at.scope);
const jp={employeeId:'test-a',date:'2026-12-01',requestId:'portal-journal-001',expectedRevision:0,note:'日誌',tomorrow:'',tasks:[{title:'工作',project:'測試專案',category:'其他',status:'done',hours:2,description:'',result:''}]};
const ap={employeeId:'test-a',date:'2026-12-01',requestId:'portal-attendance-001',expectedRevision:0,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'出勤'};
assert.equal(ctx.wpFixedLabJournalSave(a,j.scope,jp).journal.revision,1);
assert.equal(ctx.wpFixedLabAttendanceSave(a,at.scope,ap).row.revision,1);
assert.equal(ctx.wpFixedLabJournalRead(a,j.scope,'2026-12','test-a').journals.length,1);
assert.equal(ctx.wpFixedLabAttendanceRead(a,at.scope,'2026-12','test-a').rows.length,1);
assert.throws(()=>ctx.wpFixedLabJournalRead(a,at.scope,'2026-12','test-a'));
role('test-a',['staff','artwork-editor']);assert.deepEqual(allowed(a),['artwork','attendance','journal-read','journal-write']);
const art=ctx.wpFixedLabArtworkStatus(a);assert.ok(art.writesEnabled);assert.equal(ctx.wpFixedLabArtworkRead(a,art.scope).scope,art.scope);
role('test-a',['accountant']);assert.deepEqual(allowed(a),['attendance','report']);assert.throws(()=>ctx.wpFixedLabJournalRead(a,j.scope,'2026-12','test-a'));
const report=ctx.wpFixedLabReportStatus(a);assert.equal(ctx.wpFixedLabReportRead(a,report.scope,'2026-12-01','2026-12-01').report.count,1);
own(()=>{assert.deepEqual(allowed(null),['artwork','attendance','audit','journal-read','journal-write','permissions','report']);
 const ja=ctx.wpFixedLabJournalStatus(null),aa=ctx.wpFixedLabAttendanceStatus(null);assert.equal(ctx.wpFixedLabJournalAudit(null,ja.scope,'2026-12').records.length,1);assert.equal(ctx.wpFixedLabAttendanceAudit(null,aa.scope,'2026-12').records.length,1);
 const r=ctx.wpFixedLabRead(),device=r.devices.find(d=>d.employeeId==='test-a');assert.ok(ctx.wpFixedLabRevoke(device.deviceId,'test-a',r.scope).ok);});
assert.equal(portal(a).allowed,false);assert.equal(writes,2);assert.equal(journal.Journals.length,2);assert.equal(attendance.Attendance.length,2);assert.equal(locked,false);
const callCounts={};
function count(name,fn){
 singleReads=bulkReads=0;const prior=opens;const result=fn();assert.ok(result.allowed===true||result.ok===true||result.ready===true);
 callCounts[name]={singlePropertyReads:singleReads,bulkPropertyReads:bulkReads,workbookOpens:opens-prior};
 assert.equal(singleReads,0);assert.equal(bulkReads,2);
}
own(()=>{
 count('ownerPortal',()=>portal(null));count('ownerPermissionsRoute',()=>ctx.wpFixedLabPortalStatus(null,'permissions'));count('ownerConsoleRead',()=>ctx.wpFixedLabRead());
 const flags=['WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES','WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES','WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES','WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED'],prior=flags.map(k=>props[k]);flags.forEach(k=>props[k]='false');
 try{count('ownerReadiness',()=>ctx.wpFixedLabPortalReadiness(null));}finally{flags.forEach((k,i)=>{if(prior[i]===undefined)delete props[k];else props[k]=prior[i];});}
});
assert.equal(callCounts.ownerPortal.workbookOpens,0);assert.equal(callCounts.ownerPermissionsRoute.workbookOpens,0);assert.equal(callCounts.ownerConsoleRead.workbookOpens,0);assert.equal(callCounts.ownerReadiness.workbookOpens,3);
await writeFile(dir+'performance-report.json',JSON.stringify({version:1,syntheticGas:true,actualBundle:true,callCounts,realLatencyMeasured:false},null,2));
const measurements=perfLogs.filter(s=>s.startsWith('WP_PERF ')).map(s=>JSON.parse(s.slice(8)));
assert.ok(measurements.some(m=>m.operation==='portal-status'&&m.result==='confirmed'&&Object.keys(m.stepsMs).length===7));
assert.ok(measurements.some(m=>m.operation==='portal-readiness'&&m.result==='confirmed'&&Object.hasOwn(m.stepsMs,'lock-wait')&&Object.hasOwn(m.stepsMs,'attendance-inspect')));
assert.ok(measurements.some(m=>m.result==='unconfirmed'));for(const m of measurements){assert.ok(Number.isFinite(m.totalMs)&&m.totalMs>=0);assert.ok(Object.values(m.stepsMs).every(v=>Number.isFinite(v)&&v>=0));assert.ok(!/test-a|owner@example|test-attendance-book|v3\./.test(JSON.stringify(m)));}
await writeFile(dir+'rpc-report.json',JSON.stringify({syntheticGas:true,actualBundle:true,verifiedTransactions:writes,passed:true},null,2));
console.log('Combined Jie portal role and resource isolation passed');
