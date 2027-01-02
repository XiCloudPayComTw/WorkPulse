import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createHmac,createHash,randomUUID} from 'node:crypto';
import {initialMonthlyReport} from '../src/features/reports/reports.js';
import * as WorkPulseOperations from '../src/features/artwork/production-server.js';
const serverFileNames={"Core.gs":"shared/Core.gs","SharedAccess.gs":"shared/SharedAccess.gs","Monthly.gs":"shared/Monthly.gs","Simple.gs":"journals/Simple.gs","Owner.gs":"admin/Owner.gs","OwnerProjects.gs":"admin/OwnerProjects.gs","OwnerCategories.gs":"admin/OwnerCategories.gs","Attendance.gs":"attendance/Attendance.gs","AttendanceSave.gs":"attendance/AttendanceSave.gs","AttendanceRange.gs":"attendance/AttendanceRange.gs","OwnerAttendance.gs":"admin/OwnerAttendance.gs","Code.gs":"legacy/Code.gs","Review.gs":"legacy/Review.gs"};
const read=n=>readFileSync(new URL('../apps-script/'+(serverFileNames[n]||n),import.meta.url),'utf8');
const source=['Core.gs','SharedAccess.gs','Monthly.gs','Simple.gs','Owner.gs','OwnerProjects.gs','OwnerCategories.gs','Attendance.gs','AttendanceSave.gs','OwnerAttendance.gs','AttendanceRange.gs'].map(read).join('\n');
function harness(){
 let current='admin@example.com',effective='admin@example.com',counter=1,locked=false;
 const books=new Map(),files=new Map(),folders=new Map();
 const props={WORKPULSE_SHEET_ID:'control-1',WORKPULSE_ALLOWED_DOMAIN:'example.com',WORKPULSE_ADMIN_EMAIL:'admin@example.com'};
 class Sheet{
  constructor(name){this.name=name;this.rows=[];}
  getName(){return this.name;} setName(name){this.name=name;}
  getLastRow(){return this.rows.length;} getLastColumn(){return Math.max(0,...this.rows.map(r=>r.length));} getMaxRows(){return this.maxRows||500;} insertRowsAfter(at,count){assert.equal(at,this.getMaxRows());this.maxRows=at+count;}
  setFrozenRows(){} appendRow(row){this.rows.push([...row]);return this;}
  getRange(row,col,n=1,w=1){return {
    getFormula:()=>'',
    getValues:()=>Array.from({length:n},(_,i)=>Array.from({length:w},(_,j)=>this.rows[row+i-1]?.[col+j-1]??'')),
    setValues:values=>{values.forEach((v,i)=>{const z=row+i-1;this.rows[z]=this.rows[z]||[];
      v.forEach((cell,j)=>this.rows[z][col+j-1]=cell);});return this;},
    setNumberFormat:()=>this,setFontWeight:()=>this
  };}
 }
 class Book{
  constructor(id){this.id=id;this.sheets=[new Sheet('Sheet1')];}
  getId(){return this.id;} getSheets(){return this.sheets;}
  getSheetByName(name){return this.sheets.find(x=>x.name===name)||null;}
  insertSheet(name){const s=new Sheet(name);this.sheets.push(s);return s;}
 }
 function makeFile(id,name){
  const file={id,name,folder:'',getId:()=>id,getName:()=>name,
    getOwner:()=>({getEmail:()=> 'admin@example.com'}),getSharingAccess:()=> 'private',getEditors:()=>[],getViewers:()=>[],moveTo:f=>{file.folder=f.getId();},makeCopy:(title,dest)=>{const b=makeBook(title);b.sheets=books.get(id).sheets.map(s=>{const clone=new Sheet(s.name);clone.rows=s.rows.map(r=>[...r]);return clone;});const copy=files.get(b.id);copy.moveTo(dest);return copy;}};
  files.set(id,file);return file;
 }
 function makeBook(name,id){
  const key=id||'file-'+(counter++),b=new Book(key);
  books.set(key,b);makeFile(key,name);return b;
 }
 const control=makeBook('WorkPulse_Control',props.WORKPULSE_SHEET_ID);
 const scope={
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||'',setProperty:(k,v)=>{props[k]=v;},deleteProperty:k=>{delete props[k];}})},
  Session:{getActiveUser:()=>({getEmail:()=>current}),getEffectiveUser:()=>({getEmail:()=>effective})},
  SpreadsheetApp:{openById:id=>{if(!books.has(id))throw Error('Unknown spreadsheet');return books.get(id);},
    create:name=>makeBook(name),flush(){}},
  DriveApp:{Access:{PRIVATE:'private'},getFileById:id=>files.get(id),getFolderById:id=>{if(!folders.has(id))throw Error('Missing folder');return folders.get(id);},
    createFolder:name=>{const id='folder-'+(counter++);
      const folder={getId:()=>id,getOwner:()=>({getEmail:()=> 'admin@example.com'}),getSharingAccess:()=> 'private',getEditors:()=>[],getViewers:()=>[],
        getFilesByName:query=>{const items=Array.from(files.values()).filter(f=>f.folder===id&&f.name===query);
          let k=0;return {hasNext:()=>k<items.length,next:()=>items[k++]};}};
      folders.set(id,folder);return folder;}},
  LockService:{getScriptLock:()=>({waitLock:()=>{if(locked)throw Error('already locked');locked=true;},
    releaseLock:()=>{locked=false;}})},
  Utilities:{formatDate:(date,zone,pattern)=>{assert.equal(zone,'Asia/Taipei');const iso=new Date(date.getTime()+8*3600000).toISOString();return pattern==='HH:mm'?iso.slice(11,16):iso.slice(0,pattern==='yyyy-MM'?7:10);},getUuid:()=> 'uuid-'+(counter++),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),base64EncodeWebSafe:v=>Buffer.from(v).toString('base64url'),computeDigest:(_alg,v)=>createHash('sha256').update(v).digest(),DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'}},
  HtmlService:{createHtmlOutputFromFile:()=>({setTitle(){return this;},addMetaTag(){return this;},setFaviconUrl(url){this.favicon=url;return this;}})},
  console
 };
 vm.createContext(scope);vm.runInContext(source,scope);
 const entry=(person,month='2026-11',version=0,key='shared-request-0001')=>({
  date:month+'-23',employeeId:person.id,expectedRevision:version,requestId:key,note:'備註',tomorrow:'後續',
  tasks:[{title:'網站功能開發',category:'前端開發',project:'',status:'done',hours:3,description:'內容',result:'完成'}]
 });
 return {scope,control,books,files,props,as:x=>current=x,effective:x=>effective=x,
  setup:()=>scope.wpPrivateSetupMonthly_(),
  employee:()=>scope.wpOwnerSaveEmployee({name:'小明',active:true,expectedRevision:0,requestId:'employee-add-00001'}).employees[0],
  entry,makeBook};
}
test('public bundle excludes privileged owner server functions',()=>{
 const builder=readFileSync(new URL('../scripts/build-gas.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(read('Simple.gs'),/function wpOwner/);
 assert.match(builder,/dist-gas\/public/);
 assert.match(builder,/dist-gas\/admin/);
 assert.doesNotMatch(builder,/readFile\('apps-script\/Code.gs'/);
});
test('private initialization creates company folder and MonthIndex, idempotently',()=>{
 const h=harness();const first=h.setup(),second=h.setup();
 assert.equal(first.folderId,second.folderId);
 assert.ok(h.control.getSheetByName('MonthIndex'));
 assert.equal(h.files.size,1);
});
test('reading an empty month does not create a file; saving creates one indexed workbook',()=>{
 const h=harness();h.setup();const person=h.employee();h.as('');
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,0);
 assert.equal(h.files.size,1);
 const first=h.scope.wpSharedSaveJournal(h.entry(person));
 assert.equal(first.journal.revision,1);
 assert.equal(h.files.size,2);
 assert.ok(h.scope.wpMonthIndex_(h.control)['2026-11']);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,1);
 assert.equal(h.scope.wpSharedSaveJournal(h.entry(person)).deduplicated,true);
 assert.equal(h.files.size,2);
});
test('cross-month saves create separate Sheets and reports aggregate both months',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 h.scope.wpSharedSaveJournal(h.entry(p,'2026-11',0,'nov-write-0000001'));
 h.scope.wpSharedSaveJournal(h.entry(p,'2026-12',0,'dec-write-0000001'));
 const index=h.scope.wpMonthIndex_(h.control);
 assert.notEqual(index['2026-11'],index['2026-12']);
 assert.equal(h.scope.wpSharedLoadMonth('2026-12').journals.length,1);
 const result=h.scope.wpSharedQueryReport({startDate:'2026-11-01',endDate:'2026-12-31',
   employeeId:'all',project:'all',category:'all',status:'all'});
 assert.equal(result.journals.length,2);
});
test('owner deletes only by exact month and revision, anonymous cannot delete',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 const j=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 const request={journalId:j.id,date:j.date,expectedRevision:1,requestId:'delete-month-00001'};
 assert.throws(()=>h.scope.wpOwnerDeleteJournal(request),/管理員/);
 h.as('admin@example.com');
 assert.throws(()=>h.scope.wpOwnerDeleteJournal({...request,date:'2026-12-23'}),/月份試算表/);
 assert.equal(h.scope.wpOwnerDeleteJournal(request).ok,true);
 assert.equal(h.scope.wpOwnerDeleteJournal(request).deduplicated,true);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,0);
});
test('owner identity must match both active and effective user',()=>{
 const h=harness();h.setup();h.effective('another@example.com');
 assert.throws(()=>h.scope.wpOwnerBootstrap(),/雙重身分驗證/);
 assert.throws(()=>h.scope.wpPrivateSetupMonthly_(),/雙重身分驗證/);
});
test('stale journal versions cannot silently overwrite monthly entries',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 h.scope.wpSharedSaveJournal(h.entry(p));
 assert.throws(()=>h.scope.wpSharedSaveJournal(h.entry(p,'2026-11',0,'stale-write-00001')),/CONFLICT/);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,1);
});
test('old control workbook with journals requires explicit backup and migration',()=>{
 const h=harness();h.setup();const p=h.employee();
 h.control.getSheetByName('Meta').rows=h.control.getSheetByName('Meta').rows.filter(r=>r[0]!=='monthlyStorage');
 h.control.getSheetByName('Journals').appendRow(['legacy-id','2026-11-10',p.id,1,'2026-11-10T00:00Z','selected','original-request','note','next']);
 h.control.getSheetByName('Tasks').appendRow(['legacy-task','legacy-id',1,0,'','前端開發','舊資料','內容','成果','done',2]);
 assert.throws(()=>h.scope.wpPrivateSetupMonthly_(),/請先備份/);
 assert.throws(()=>h.scope.wpPrivateMigrateLegacyMonthly_(),/先備份/);
 const backup=h.makeBook('backup');const snapshot=backup.insertSheet('Journals');
 snapshot.appendRow(['journalId','date','employeeId','revision','updatedAt','updatedBy','requestId','note','tomorrow']);
 snapshot.appendRow([...h.control.getSheetByName('Journals').rows[1]]);
 h.props.WORKPULSE_BACKUP_SHEET_ID=backup.getId();
 const migrated=h.scope.wpPrivateMigrateLegacyMonthly_();
 assert.equal(migrated.legacyJournals,1);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals[0].id,'legacy-id');
 assert.equal(h.scope.wpPrivateMigrateLegacyMonthly_().alreadyMigrated,true);
});
test('malformed month metadata rejects queries instead of returning incorrect data',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 h.scope.wpSharedSaveJournal(h.entry(p));
 const book=h.books.get(h.scope.wpMonthIndex_(h.control)['2026-11']);
 const meta=book.getSheetByName('Meta').rows.find(r=>r[0]==='month');meta[1]='2026-10';
 assert.throws(()=>h.scope.wpSharedLoadMonth('2026-11'),/索引不符/);
});

test('private first-time bootstrap creates controller and folder only under configured company identity',()=>{
 const h=harness();
 delete h.props.WORKPULSE_SHEET_ID;
 const result=h.scope.wpPrivateCreateWorkspace_();
 assert.equal(result.ok,true);
 assert.ok(h.props.WORKPULSE_SHEET_ID.startsWith('file-'));
 assert.ok(h.props.WORKPULSE_FOLDER_ID.startsWith('folder-'));
 assert.equal(h.scope.wpPrivateCreateWorkspace_().controlId,h.props.WORKPULSE_SHEET_ID);
 h.as('guest@example.com');
 assert.throws(()=>h.scope.wpPrivateCreateWorkspace_(),/公司 Google 帳號/);
});
test('migrator refuses a backup that does not match the control workbook',()=>{
 const h=harness();h.setup();const p=h.employee();
 h.control.getSheetByName('Meta').rows=h.control.getSheetByName('Meta').rows.filter(r=>r[0]!=='monthlyStorage');
 h.control.getSheetByName('Journals').appendRow(['keep-this','2026-11-12',p.id,1,'now','selected','req','note','next']);
 const backup=h.makeBook('invalid-backup');
 backup.insertSheet('Journals').appendRow(['journalId','date','employeeId','revision','updatedAt','updatedBy','requestId','note','tomorrow']);
 h.props.WORKPULSE_BACKUP_SHEET_ID=backup.getId();
 assert.throws(()=>h.scope.wpPrivateMigrateLegacyMonthly_(),/備份與目前控制表/);
 assert.equal(h.scope.wpMonthIndex_(h.control)['2026-11'],undefined);
});

test('attendance is stored in monthly Attendance sheet, with exact clock and break minutes',()=>{
 const h=harness();h.setup();const employee=h.employee();h.as('');
 const payload={date:'2026-11-25',employeeId:employee.id,dayType:'workday',
  startTime:'09:00',endTime:'20:00',breakMinutes:60,leaveType:'none',
  leaveMinutes:0,notes:'網站專案加班',expectedRevision:0,requestId:'att-save-00000001'};
 const first=h.scope.wpAttendanceSave(payload);
 assert.equal(first.row.workedMinutes,600);
 assert.equal(first.row.overtimeMinutes,120);
 assert.equal(first.row.overtimePay,undefined);
 assert.equal(h.scope.wpAttendanceSave(payload).deduplicated,true);
 assert.equal(h.scope.wpAttendanceLoad({month:'2026-11',employeeId:employee.id}).rows.length,1);
 assert.equal(h.scope.wpMonthIndex_(h.control)['2026-11']?.startsWith('file-'),true);
});
test('temporary wages never reach Sheets or attendance APIs; expected days can be configured',()=>{
 const h=harness();h.setup();const e=h.employee();h.as('');
 const config={employeeId:e.id,month:'2026-11',expectedDays:20,expectedRevision:0,
   requestId:'att-cfg-00000001'};
 assert.throws(()=>h.scope.wpOwnerSaveAttendanceConfig(config),/管理員/);
 h.as('admin@example.com');
 assert.throws(()=>h.scope.wpOwnerSaveAttendanceConfig({...config,monthlyWage:36000}),/禁止儲存/);
 const set=h.scope.wpOwnerSaveAttendanceConfig(config);
 assert.equal(set.ok,true);assert.equal(set.config.expectedDays,20);
 assert.equal(set.config.monthlyWage,undefined);
 const settings=h.control.getSheetByName('AttendanceSettings');
 assert.equal(settings.rows[1][2],'');
 h.as('');
 const form={date:'2026-11-25',employeeId:e.id,dayType:'workday',startTime:'09:00',
  endTime:'19:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,
  notes:'加班',expectedRevision:0,requestId:'att-pay-00000001'};
 assert.throws(()=>h.scope.wpAttendanceSave({...form,monthlyWage:36000}),/禁止上傳/);
 assert.throws(()=>h.scope.wpAttendanceSave({...form,overtimePay:200}),/禁止上傳/);
 const saved=h.scope.wpAttendanceSave(form);
 assert.equal(saved.row.workedMinutes,540);
 assert.equal(saved.row.overtimeMinutes,60);
 assert.equal(saved.row.overtimePay,undefined);
 const loaded=h.scope.wpAttendanceLoad({month:'2026-11',employeeId:e.id});
 assert.equal(loaded.expectedDays,20);
 assert.equal(loaded.wageConfigured,undefined);
 assert.equal(loaded.monthlyWage,undefined);
 assert.equal(loaded.rows[0].overtimePay,undefined);
 const monthBook=h.books.get(h.scope.wpMonthIndex_(h.control)['2026-11']);
 assert.equal(monthBook.getSheetByName('Attendance').rows[1][11],'');
 // Historical sensitive cells, if any, are excluded from BOTH public and private APIs.
 settings.rows[1][2]=80000;
 monthBook.getSheetByName('Attendance').rows[1][11]=987654;
 assert.equal(h.scope.wpAttendanceLoad({month:'2026-11',employeeId:e.id}).rows[0].overtimePay,undefined);
 h.as('admin@example.com');
 assert.equal(h.scope.wpOwnerAttendanceConfig({month:'2026-11',employeeId:e.id}).monthlyWage,undefined);
});
test('attendance supports rest days, holiday premium and leave-only records',()=>{
 const h=harness();h.setup();const e=h.employee();
 h.scope.wpOwnerSaveAttendanceConfig({employeeId:e.id,month:'2026-11',
  expectedDays:20,expectedRevision:0,requestId:'att-cfg-00000002'});
 h.as('');
 const rest=h.scope.wpAttendanceSave({date:'2026-11-21',employeeId:e.id,dayType:'rest',
  startTime:'09:00',endTime:'15:00',breakMinutes:0,leaveType:'none',
  leaveMinutes:0,notes:'週末支援',expectedRevision:0,requestId:'att-rest-00000001'});
 assert.equal(rest.row.overtimePay,undefined);
 const holiday=h.scope.wpAttendanceSave({date:'2026-11-24',employeeId:e.id,dayType:'holiday',
  startTime:'09:00',endTime:'11:00',breakMinutes:0,leaveType:'none',
  leaveMinutes:0,notes:'國定假日',expectedRevision:0,requestId:'att-holiday-0001'});
 assert.equal(holiday.row.overtimePay,undefined);
 const leave=h.scope.wpAttendanceSave({date:'2026-11-25',employeeId:e.id,dayType:'workday',
  startTime:'',endTime:'',breakMinutes:0,leaveType:'annual',leaveMinutes:480,
  notes:'整日特休',expectedRevision:0,requestId:'att-leave-0000001'});
 assert.equal(leave.row.workedMinutes,0);
 assert.equal(leave.row.leaveMinutes,480);
 assert.equal(h.scope.wpAttendanceLoad({month:'2026-11',employeeId:e.id}).rows.length,3);
});
test('attendance version conflicts refuse stale overwrites and other employee data',()=>{
 const h=harness();h.setup();const e=h.employee();h.as('');
 const input={date:'2026-11-25',employeeId:e.id,dayType:'workday',startTime:'08:00',
  endTime:'17:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,
  notes:'',expectedRevision:0,requestId:'att-conflict-00001'};
 h.scope.wpAttendanceSave(input);
 assert.throws(()=>h.scope.wpAttendanceSave({...input,requestId:'att-conflict-00002'}),/CONFLICT/);
 assert.throws(()=>h.scope.wpAttendanceSave({...input,employeeId:'invalid-employee',
  requestId:'att-invalid-00001'}),/有效的出勤人員/);
});

test('explicitly authorized company design operator can edit payroll settings but cannot initialize storage',()=>{
 const h=harness();h.setup();const p=h.employee();
 h.props.WORKPULSE_OPERATOR_EMAIL='design.dev@example.com';
 h.as('design.dev@example.com');h.effective('design.dev@example.com');
 const settings=h.scope.wpOwnerSaveAttendanceConfig({
  employeeId:p.id,month:'2026-11',expectedDays:22,
  expectedRevision:0,requestId:'operator-rate-00001'
 });
 assert.equal(settings.ok,true);
 assert.equal(h.scope.wpOwnerAttendanceConfig({employeeId:p.id,month:'2026-11'}).expectedDays,22);
 assert.throws(()=>h.scope.wpPrivateSetupMonthly_(),/公司資料持有帳號/);
 assert.throws(()=>h.scope.wpPrivateMigrateLegacyMonthly_(),/公司資料持有帳號/);
 h.as('intruder@example.com');h.effective('intruder@example.com');
 assert.throws(()=>h.scope.wpOwnerAttendanceConfig({employeeId:p.id,month:'2026-11'}),/管理帳號/);
});

test('payroll date range loads separate months without creating empty Sheets',()=>{
 const h=harness();h.setup();const e=h.employee();
 const before=h.books.size;
 let empty=h.scope.wpAttendanceRange({employeeId:e.id,startDate:'2026-11-01',endDate:'2026-12-31'});
 assert.equal(empty.rows.length,0);
 assert.equal(h.books.size,before);
 for(const [date,key] of [['2026-11-26','range-payroll-001'],['2026-12-01','range-payroll-002']]){
  h.scope.wpAttendanceSave({date,employeeId:e.id,dayType:'workday',
   startTime:'09:00',endTime:'20:00',breakMinutes:60,leaveType:'none',
   leaveMinutes:0,notes:'跨月測試',expectedRevision:0,requestId:key+'0001'});
 }
 const result=h.scope.wpAttendanceRange({employeeId:e.id,startDate:'2026-11-25',endDate:'2026-12-02'});
 assert.equal(result.rows.length,2);
 assert.equal(result.rows[0].date,'2026-11-26');
 assert.equal(result.rows[1].date,'2026-12-01');
 assert.equal(result.rows[0].overtimePay,undefined);
 assert.equal(result.rows[0].monthlyWage,undefined);
 assert.equal(h.books.size,before+2);
});
test('payroll range rejects salary transport, invalid employees and oversized spans',()=>{
 const h=harness();h.setup();const e=h.employee();
 const input={employeeId:e.id,startDate:'2026-11-01',endDate:'2026-11-30'};
 assert.throws(()=>h.scope.wpAttendanceRange({...input,monthlyWage:60000}),/不得傳送/);
 assert.throws(()=>h.scope.wpAttendanceRange({...input,overtimePay:10}),/不得傳送/);
 assert.throws(()=>h.scope.wpAttendanceRange({...input,employeeId:'fake-employee'}),/有效的出勤人員/);
 assert.throws(()=>h.scope.wpAttendanceRange({...input,endDate:'2028-12-31'}),/366/);
});

test('owner can rename a project without changing its id or saved historic journal text',()=>{
 const h=harness();h.setup();const e=h.employee();
 const oldProject=h.scope.wpOwnerBootstrap().projects.find(p=>p.name==='一般專案');
 assert.ok(oldProject);
 const record=h.entry(e);record.tasks[0].project='一般專案';
 h.as('');
 const saved=h.scope.wpSharedSaveJournal(record);
 assert.equal(saved.journal.tasks[0].project,'一般專案');
 h.as('admin@example.com');
 const input={id:oldProject.id,name:'營運設計',active:true,expectedRevision:oldProject.revision,
  requestId:'project-rename-00001'};
 const changed=h.scope.wpOwnerSaveProject(input);
 assert.equal(changed.ok,true);
 assert.equal(changed.projects.find(p=>p.id===oldProject.id).name,'營運設計');
 assert.equal(h.scope.wpOwnerSaveProject(input).deduplicated,true);
 assert.throws(()=>h.scope.wpOwnerSaveProject({...input,requestId:'project-stale-00001'}),/CONFLICT/);
 const audit=h.control.getSheetByName('Audit').rows;
 assert.ok(audit.some(row=>row[3]==='project.saved'));
 h.as('');
 const bootstrap=h.scope.wpSharedBootstrap('2026-11');
 assert.ok(bootstrap.store.projects.includes('營運設計'));
 assert.ok(!bootstrap.store.projects.includes('一般專案'));
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals[0].tasks[0].project,'一般專案');
 const edited=h.entry(e,'2026-11',1,'previous-project-0001');
 edited.tasks[0].project='一般專案';
 assert.equal(h.scope.wpSharedSaveJournal(edited).journal.revision,2);
 const another=h.entry(e,'2026-11',0,'archived-project-0001');
 another.date='2026-11-24';another.tasks[0].project='一般專案';
 assert.throws(()=>h.scope.wpSharedSaveJournal(another),/專案尚未建立或已更名/);
});
test('project management is private, validates duplicates and supports new projects',()=>{
 const h=harness();h.setup();
 const payload={name:'專案 A',active:true,expectedRevision:0,requestId:'project-create-0001'};
 h.as('guest@example.com');
 assert.throws(()=>h.scope.wpOwnerSaveProject(payload),/管理員/);
 h.as('admin@example.com');
 const created=h.scope.wpOwnerSaveProject(payload);
 assert.equal(created.ok,true);
 assert.ok(created.projects.some(p=>p.name==='專案 A'));
 assert.throws(()=>h.scope.wpOwnerSaveProject({...payload,requestId:'project-create-0002'}),/重複/);
 const item=created.projects.find(p=>p.name==='專案 A');
 assert.equal(h.scope.wpOwnerSaveProject({id:item.id,name:'專案 A',active:false,
  expectedRevision:item.revision,requestId:'project-disable-0001'}).ok,true);
 assert.ok(!h.scope.wpSharedBootstrap('2026-11').store.projects.includes('專案 A'));
});

test('owner-managed work types are stored in controller Meta without altering monthly files',()=>{
 const h=harness();h.setup();
 h.as('');
 const initial=h.scope.wpSharedBootstrap('2026-11').store.categories;
 assert.ok(initial.includes('前端開發'));
 const update={categories:['現場施工','工程管理','前端開發'],expectedRevision:0,requestId:'category-save-00001'};
 assert.throws(()=>h.scope.wpOwnerSaveCategories(update),/管理員/);
 h.as('admin@example.com');
 const first=h.scope.wpOwnerSaveCategories(update);
 assert.equal(first.ok,true);assert.equal(first.revision,1);
 assert.equal(h.scope.wpOwnerSaveCategories(update).deduplicated,true);
 assert.throws(()=>h.scope.wpOwnerSaveCategories({...update,requestId:'category-stale-0001'}),/CONFLICT/);
 assert.throws(()=>h.scope.wpOwnerSaveCategories({categories:['相同','相同'],expectedRevision:1,requestId:'category-dupe-00001'}),/重複/);
 const meta=h.control.getSheetByName('Meta');
 assert.ok(meta.rows.some(row=>row[0]==='workCategories'));
 assert.equal(h.files.size,1);
 h.as('');
 assert.deepEqual(Array.from(h.scope.wpSharedBootstrap('2026-11').store.categories),update.categories);
});
test('renamed work type does not erase old journal and old type is only valid on original edits',()=>{
 const h=harness();h.setup();const worker=h.employee();
 h.as('');
 const first=h.scope.wpSharedSaveJournal(h.entry(worker));
 assert.equal(first.journal.tasks[0].category,'前端開發');
 h.as('admin@example.com');
 h.scope.wpOwnerSaveCategories({categories:['現場施工','設計整合'],expectedRevision:0,requestId:'category-rename-001'});
 h.as('');
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals[0].tasks[0].category,'前端開發');
 const edit=h.entry(worker,'2026-11',1,'category-edit-00001');
 assert.equal(h.scope.wpSharedSaveJournal(edit).journal.revision,2);
 const fresh=h.entry(worker,'2026-11',0,'category-new-00001');
 fresh.date='2026-11-24';
 assert.throws(()=>h.scope.wpSharedSaveJournal(fresh),/分類、狀態或投入工時無效/);
 fresh.tasks[0].category='現場施工';
 assert.equal(h.scope.wpSharedSaveJournal(fresh).journal.tasks[0].category,'現場施工');
});

test('public source contains dynamic category reader but no owner category mutation',()=>{
 const shared=read('Core.gs'),simple=read('Simple.gs'),privileged=read('OwnerCategories.gs');
 assert.match(shared,/function wsCategories_/);
 assert.match(simple,/wsCategories_\(book\)/);
 assert.doesNotMatch(shared+'\n'+simple,/function wpOwnerSaveCategories/);
 assert.match(privileged,/function wpOwnerSaveCategories/);
});

test('schedule edits are private, revisioned, monthly and do not mutate attendance',()=>{
 const h=harness();h.setup();const e=h.employee();
 const input={employeeId:e.id,month:'2026-11',days:{'2026-11-23':'holiday'},expectedRevision:0,requestId:'schedule-00000001'};
 h.as('');assert.throws(()=>h.scope.wpOwnerSaveAttendanceSchedule(input),/管理員/);
 h.as('admin@example.com');const result=h.scope.wpOwnerSaveAttendanceSchedule(input);
 assert.equal(result.schedule.revision,1);assert.equal(h.scope.wpOwnerSaveAttendanceSchedule(input).deduplicated,true);
 assert.throws(()=>h.scope.wpOwnerSaveAttendanceSchedule({...input,requestId:'schedule-00000002'}),/CONFLICT/);
 assert.throws(()=>h.scope.wpOwnerSaveAttendanceSchedule({...input,days:{'2026-12-01':'rest'}}),/日期/);
 h.as('');const loaded=h.scope.wpAttendanceLoad({employeeId:e.id,month:'2026-11'});
 assert.equal(loaded.schedule.days['2026-11-23'],'holiday');assert.equal(loaded.rows.length,0);
 assert.equal(h.files.size,1);
});

test('attendance export range returns only read-only monthly schedule and no pay',()=>{
 const h=harness();h.setup();const e=h.employee();
 h.scope.wpOwnerSaveAttendanceSchedule({employeeId:e.id,month:'2026-11',days:{'2026-11-23':'holiday'},expectedRevision:0,requestId:'export-schedule-0001'});
 const result=h.scope.wpAttendanceRange({employeeId:e.id,startDate:'2026-11-01',endDate:'2026-12-02'});
 assert.equal(result.scheduleByMonth['2026-11'].days['2026-11-23'],'holiday');assert.equal(result.scheduleByMonth['2026-12'].revision,0);assert.equal(result.rows.length,0);assert.equal(h.files.size,1);
});

test('maintenance is owner-only and lists soft-deleted journals',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 const row=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 assert.throws(()=>h.scope.wpOwnerMaintenance({month:'2026-11'}),/管理帳號/);
 h.as('admin@example.com');h.scope.wpOwnerDeleteJournal({journalId:row.id,date:row.date,expectedRevision:1,requestId:'maintenance-delete-001'});
 const data=h.scope.wpOwnerMaintenance({month:'2026-11'});
 assert.equal(data.deletedCount,1);assert.equal(data.deleted[0].id,row.id);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,0);
});
test('backup rejects unverified account and missing private destination',()=>{
 const h=harness();h.setup();h.as('');
 assert.throws(()=>h.scope.wpOwnerBackupWorkbook({target:'control',requestId:'backup-test-001'}),/持有帳號/);
 h.as('admin@example.com');assert.throws(()=>h.scope.wpOwnerBackupWorkbook({target:'control',requestId:'backup-test-001'}),/備份資料夾/);
 assert.equal(h.files.size,1);
});

test('backup copies one workbook without modifying live index, retries same ID, rejects shared folder',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 const row=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 h.as('admin@example.com');const folder=h.scope.DriveApp.createFolder('Private backups');
 h.props.WORKPULSE_BACKUP_FOLDER_ID=folder.getId();
 const index=JSON.stringify(h.scope.wpMonthIndex_(h.control));
 const request={target:'2026-11',requestId:'backup-month-001'};
 const result=h.scope.wpOwnerBackupWorkbook(request);
 assert.equal(result.ok,true);assert.equal(result.sheets.length,6);
 assert.equal(h.files.size,3);assert.equal(JSON.stringify(h.scope.wpMonthIndex_(h.control)),index);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals[0].id,row.id);
 assert.equal(h.scope.wpOwnerBackupWorkbook(request).backupId,result.backupId);
 assert.equal(h.files.size,3);
 folder.getViewers=()=>[{getEmail:()=> 'other@example.com'}];
 assert.throws(()=>h.scope.wpOwnerBackupWorkbook({target:'control',requestId:'backup-control-001'}),/持有者專用/);
 assert.equal(h.files.size,3);
});

test('recovery preview is private, preserves deleted content, flags live collision, never writes',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 const original=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 h.as('admin@example.com');h.scope.wpOwnerDeleteJournal({journalId:original.id,date:original.date,expectedRevision:1,requestId:'recovery-delete-001'});
 h.as('');assert.throws(()=>h.scope.wpOwnerRecoveryPreview({journalId:original.id,date:original.date,expectedRevision:1}),/管理帳號/);
 const live=h.scope.wpSharedSaveJournal(h.entry(p,'2026-11',0,'recovery-new-001')).journal;
 h.as('admin@example.com');const result=h.scope.wpOwnerRecoveryPreview({journalId:original.id,date:original.date,expectedRevision:1});
 assert.equal(result.readOnly,true);assert.equal(result.activeCollision,true);assert.equal(result.journal.tasks[0].description,'內容');
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals[0].id,live.id);
 assert.throws(()=>h.scope.wpOwnerRecoveryPreview({journalId:original.id,date:original.date,expectedRevision:2}),/CONFLICT/);
});
test('backup verification detects changed cell values even with equal row counts',()=>{
 const h=harness();h.setup();const folder=h.scope.DriveApp.createFolder('Private backups');
 h.props.WORKPULSE_BACKUP_FOLDER_ID=folder.getId();
 const request={target:'control',requestId:'backup-content-001'},result=h.scope.wpOwnerBackupWorkbook(request);
 h.books.get(result.backupId).getSheetByName('Meta').rows[1][1]='tampered';
 assert.throws(()=>h.scope.wpOwnerBackupWorkbook(request),/內容不同/);
});
test('daily backup requires registered trigger and effective owner, records successful run',()=>{
 const h=harness();h.setup();const folder=h.scope.DriveApp.createFolder('Private backups');
 h.props.WORKPULSE_BACKUP_FOLDER_ID=folder.getId();h.props.WORKPULSE_BACKUP_TRIGGER_UID='trigger-123';
 h.as('');assert.throws(()=>h.scope.wpDailyBackup_({triggerUid:'wrong'}),/未驗證/);
 h.effective('other@example.com');assert.throws(()=>h.scope.wpDailyBackup_({triggerUid:'trigger-123'}),/持有帳號/);
 h.effective('admin@example.com');const result=h.scope.wpDailyBackup_({triggerUid:'trigger-123'});
 assert.equal(result.ok,true);assert.equal(h.files.size,2);
 assert.equal(JSON.parse(h.props.WORKPULSE_BACKUP_LAST_RUN).ok,true);
 h.scope.wpDailyBackup_({triggerUid:'trigger-123'});assert.equal(h.files.size,2);
});

test('task index groups by journal and preserves revision filtering',()=>{
 const h=harness(),j={journalId:'a',date:'2026-11-01',employeeId:'e',revision:2};
 const tasks=[{journalId:'a',revision:1,title:'old'},{journalId:'a',revision:2,title:'new',position:1},{journalId:'b',revision:2,title:'other'}];
 const index=h.scope.wsTaskIndex_(tasks);assert.equal(index.get('a').length,2);
 const result=h.scope.wsRecord_(j,index.get('a'));assert.equal(result.tasks.length,1);assert.equal(result.tasks[0].title,'new');
});

test('domain mode denies unknown or outside users, accepts company account but selected name remains separate',()=>{
 const h=harness();h.setup();const p=h.employee();h.props.WORKPULSE_ACCESS_MODE='domain';
 h.as('');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/公司網域/);
 h.as('outside@elsewhere.com');assert.throws(()=>h.scope.wpSharedLoadMonth('2026-11'),/公司網域/);
 assert.throws(()=>h.scope.wpAttendanceLoad({employeeId:p.id,month:'2026-11'}),/公司網域/);
 assert.throws(()=>h.scope.wpAttendanceRange({employeeId:p.id,startDate:'2026-11-01',endDate:'2026-11-30'}),/公司網域/);
 h.as('colleague@example.com');assert.equal(h.scope.wpSharedBootstrap('2026-11').user.email,'colleague@example.com');
 h.scope.WP_PORTAL_KIND='admin';assert.throws(()=>h.scope.wpSharedSaveJournal(h.entry(p)),/員工入口/);
 h.scope.WP_PORTAL_KIND='public';assert.equal(h.scope.wpSharedSaveJournal(h.entry(p)).ok,true);
});
test('shared pause blocks field writes in both portals; domain delete requires maintenance window',()=>{
 const h=harness();h.setup();const p=h.employee();h.props.WORKPULSE_ACCESS_MODE='domain';
 const j=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 assert.throws(()=>h.scope.wpOwnerDeleteJournal({journalId:j.id,date:j.date,expectedRevision:1,requestId:'pause-delete-001'}),/停寫/);
 const first=h.scope.workPulsePauseFieldWrites();assert.equal(h.scope.workPulsePauseFieldWrites().pausedAt,first.pausedAt);
 assert.throws(()=>h.scope.wpSharedSaveJournal(h.entry(p,'2026-12',0,'paused-write-001')),/暫停正式儲存/);
 assert.throws(()=>h.scope.wpFieldWriteGuard_(h.control),/暫停正式儲存/);
 assert.throws(()=>h.scope.wpOwnerDeleteJournal({journalId:j.id,date:j.date,expectedRevision:1,requestId:'pause-delete-001'}),/停寫/);
 h.scope.wpRequireMaintenanceWindow_(h.control,Date.parse(first.pausedAt)+600001);
 assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,1);
 assert.equal(h.scope.workPulseResumeFieldWrites().pausedAt,'');
 assert.equal(h.scope.wpSharedSaveJournal(h.entry(p,'2026-12',0,'paused-write-001')).ok,true);
});
test('deployment check is read-only and never reports formal verification',()=>{
 const h=harness();h.setup();const before=h.files.size;
 const result=h.scope.workPulseDeploymentCheck();
 assert.equal(result.productionVerified,false);assert.equal(result.configurationPassed,false);
 assert.equal(result.checks.find(x=>x.key==='backupFolder').ok,false);assert.equal(h.files.size,before);
 h.as('');assert.throws(()=>h.scope.workPulseDeploymentCheck(),/持有帳號/);
});

test('month file verification detects malformed header and leaves source untouched',()=>{
 const h=harness();h.setup();const p=h.employee();
 h.scope.wpSharedSaveJournal(h.entry(p,'2026-11',0,'verify-month-001'));
 h.scope.wpSharedSaveJournal(h.entry(p,'2026-12',0,'verify-month-002'));
 const index=h.scope.wpMonthIndex_(h.control),before=h.files.size;
 const first=h.scope.workPulseVerifyMonthFiles();
 assert.equal(first.ok,true);assert.equal(first.checked,2);assert.equal(first.results[0].month,'2026-12');assert.equal(first.productionVerified,false);
 h.books.get(index['2026-11']).getSheetByName('Tasks').rows[0][0]='bad header';
 const broken=h.scope.workPulseVerifyMonthFiles();
 assert.equal(broken.ok,false);assert.match(broken.results[1].error,/表頭/);
 h.props.WORKPULSE_VERIFY_FROM_MONTH='2026-11';assert.equal(h.scope.workPulseVerifyMonthFiles().checked,1);
 assert.equal(h.files.size,before);h.as('');assert.throws(()=>h.scope.workPulseVerifyMonthFiles(),/持有帳號/);
});

test('migration preflight is owner-only, read-only and flags existing or deleted journals',()=>{
 const h=harness();h.setup();const p=h.employee();
 const row=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 const key={kind:'journal',date:row.date,employeeId:p.id},input={month:'2026-11',keys:[key,{...key,date:'2026-11-24'}]};
 const before=h.files.size;
 let result=h.scope.wpOwnerMigrationPreflight(input);
 assert.equal(result.results[0].status,'exists');assert.equal(result.results[1].status,'not-found');assert.equal(result.readOnly,true);
 assert.throws(()=>h.scope.wpOwnerMigrationPreflight({month:'2026-11',keys:[key,key]}),/重複/);
 assert.throws(()=>h.scope.wpOwnerMigrationPreflight({month:'2026-11',keys:[{...key,note:'secret'}]}),/只接受/);
 h.scope.wpOwnerDeleteJournal({journalId:row.id,date:row.date,expectedRevision:1,requestId:'migration-delete-001'});
 assert.equal(h.scope.wpOwnerMigrationPreflight(input).results[0].status,'deleted-history');
 assert.equal(h.scope.wpOwnerMigrationPreflight({month:'2026-12',keys:[{...key,date:'2026-12-01'}]}).results[0].status,'not-found');
 assert.equal(h.files.size,before);h.as('');assert.throws(()=>h.scope.wpOwnerMigrationPreflight(input),/持有帳號/);
});

test('offline scope is only advertised with verified domain identity and explicit deployment namespace',()=>{
 const h=harness();h.setup();h.employee();h.props.WORKPULSE_OFFLINE_SCOPE='company_offline_2026_v1';
 assert.equal(h.scope.wpSharedBootstrap('2026-11').offlineScope,'');
 h.props.WORKPULSE_ACCESS_MODE='domain';h.as('staff@example.com');
 assert.equal(h.scope.wpSharedBootstrap('2026-11').offlineScope,'company_offline_2026_v1');
 h.props.WORKPULSE_OFFLINE_SCOPE='short';assert.equal(h.scope.wpSharedBootstrap('2026-11').offlineScope,'');
});

test('initialization preflight is read-only before configuration and rejects non-owner',()=>{
 const h=harness();delete h.props.WORKPULSE_SHEET_ID;
 const before=JSON.stringify(h.props),files=h.files.size;
 const report=h.scope.workPulseInitializationCheck();
 assert.equal(report.readOnly,true);assert.equal(report.canInitialize,true);assert.equal(report.productionVerified,false);
 assert.equal(JSON.stringify(h.props),before);assert.equal(h.files.size,files);
 h.as('staff@example.com');assert.throws(()=>h.scope.workPulseInitializationCheck(),/持有帳號/);
});
test('first-run initialization blocks shared folder and malformed control before writes',()=>{
 const h=harness(),folder=h.scope.DriveApp.createFolder('shared');
 h.props.WORKPULSE_FOLDER_ID=folder.getId();folder.getEditors=()=>[{getEmail:()=> 'staff@example.com'}];
 assert.equal(h.scope.workPulseInitializationCheck().canInitialize,false);
 assert.throws(()=>h.scope.workPulseInitialize(),/初始化已停止/);
 assert.equal(h.control.getSheets().length,1);
 folder.getEditors=()=>[];h.control.getSheets()[0].appendRow(['unrelated content']);
 assert.throws(()=>h.scope.workPulseInitialize(),/非預期/);
 assert.equal(h.control.getSheets().length,1);assert.equal(h.files.size,1);
});
test('initialization remains idempotent for clean and existing workspaces',()=>{
 const h=harness(),first=h.scope.workPulseInitialize(),second=h.scope.workPulseInitialize();
 assert.equal(first.controlId,second.controlId);assert.equal(first.folderId,second.folderId);
 assert.equal(h.files.size,1);assert.equal(h.scope.workPulseInitializationCheck().canInitialize,true);
 h.props.WORKPULSE_BACKUP_FOLDER_ID=first.folderId;assert.equal(h.scope.workPulseInitializationCheck().canInitialize,false);
});
test('deployment check verifies real visible trigger UID and recent non-future success',()=>{
 const h=harness();h.setup();h.props.WORKPULSE_ACCESS_MODE='domain';
 h.props.WORKPULSE_BACKUP_FOLDER_ID=h.scope.DriveApp.createFolder('backup').getId();
 h.props.WORKPULSE_BACKUP_TRIGGER_UID='trigger-1';
 h.props.WORKPULSE_BACKUP_LAST_RUN=JSON.stringify({ok:true,completedAt:new Date().toISOString()});
 h.scope.ScriptApp={getProjectTriggers:()=>[]};
 const check=()=>h.scope.workPulseDeploymentCheck().checks.find(x=>x.key==='backupRegistration');
 assert.equal(check().ok,false);
 h.scope.ScriptApp.getProjectTriggers=()=>[{getHandlerFunction:()=> 'wpDailyBackup_',getUniqueId:()=> 'trigger-1'}];
 assert.equal(check().ok,true);assert.equal(h.scope.workPulseDeploymentCheck().productionVerified,false);
 h.props.WORKPULSE_BACKUP_LAST_RUN=JSON.stringify({ok:true,completedAt:new Date(Date.now()+3600000).toISOString()});
 assert.equal(check().ok,false);
});

test('clean first run creates one private control and folder and reuses both',()=>{
 const h=harness();delete h.props.WORKPULSE_SHEET_ID;
 const before=h.files.size,first=h.scope.workPulseInitialize(),again=h.scope.workPulseInitialize();
 assert.equal(h.files.size,before+1);assert.equal(first.controlId,again.controlId);assert.equal(first.folderId,again.folderId);
 assert.equal(h.scope.workPulseInitializationCheck().canInitialize,true);
});

test('monthly integrity checks revisions, duplicate date, missing tasks and orphan requests without writing',()=>{
 const h=harness();h.setup();const p=h.employee(),j=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 h.scope.wpSharedSaveJournal(h.entry(p,'2026-11',1,'second-revision-001'));
 const input={month:'2026-11'},book=h.books.get(h.scope.wpMonthIndex_(h.control)['2026-11']);
 assert.equal(h.scope.wpOwnerMonthIntegrity(input).status,'passed');
 assert.equal(h.scope.wpOwnerMonthIntegrity({month:'2026-12'}).status,'not-found');
 const tasks=book.getSheetByName('Tasks'),rows=book.getSheetByName('Journals');
 rows.appendRow(['duplicate',j.date,p.id,1,'','','missing','','']);
 tasks.appendRow(['bad-task','unknown',1,0,'','','','','','done',1]);
 const before=JSON.stringify(book.sheets.map(s=>s.rows)),result=h.scope.wpOwnerMonthIntegrity(input);
 assert.equal(result.status,'issues');for(const code of ['duplicate-person-date','current-tasks','current-request','task-reference'])assert.ok(result.issues.some(x=>x.code===code));
 assert.equal(JSON.stringify(book.sheets.map(s=>s.rows)),before);assert.equal(result.productionVerified,false);
 h.as('staff@example.com');assert.throws(()=>h.scope.wpOwnerMonthIntegrity(input),/持有帳號/);
});
test('restore comparison rejects live file IDs, distinguishes copied values and never modifies index',()=>{
 const h=harness();h.setup();const p=h.employee();h.scope.wpSharedSaveJournal(h.entry(p));
 const live=h.scope.wpMonthIndex_(h.control)['2026-11'],folder=h.scope.DriveApp.createFolder('restore');
 const a=h.files.get(live).makeCopy('backup',folder),b=a.makeCopy('restore',folder);
 Object.assign(h.props,{WORKPULSE_RESTORE_VERIFY_MONTH:'2026-11',WORKPULSE_RESTORE_SOURCE_ID:a.getId(),WORKPULSE_RESTORE_COPY_ID:b.getId()});
 assert.equal(h.scope.workPulseCompareRestoredMonth().valuesMatch,true);
 h.books.get(b.getId()).getSheetByName('Journals').rows[1][7]='different';
 assert.equal(h.scope.workPulseCompareRestoredMonth().valuesMatch,false);
 h.props.WORKPULSE_RESTORE_COPY_ID=live;assert.throws(()=>h.scope.workPulseCompareRestoredMonth(),/正式索引/);
 assert.equal(h.scope.wpMonthIndex_(h.control)['2026-11'],live);
});

test('integrity accepts attendance and a recreated same-date journal after logical deletion',()=>{
 const h=harness();h.setup();const p=h.employee(),j=h.scope.wpSharedSaveJournal(h.entry(p)).journal;
 h.scope.wpOwnerDeleteJournal({journalId:j.id,date:j.date,expectedRevision:1,requestId:'accept-delete-0001'});
 h.scope.wpSharedSaveJournal(h.entry(p,'2026-11',0,'accept-create-0001'));
 h.scope.wpAttendanceSave({date:j.date,employeeId:p.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'',expectedRevision:0,requestId:'accept-att-0001'});
 const report=h.scope.wpOwnerMonthIntegrity({month:'2026-11'});assert.equal(report.status,'passed');assert.equal(report.counts.deletedJournals,1);assert.equal(report.counts.attendance,1);
});


test('unified portal fails closed, only verified primary owner can call any privileged RPC',()=>{
 const h=harness();h.setup();const p=h.employee();h.scope.WP_PORTAL_KIND='unified';
 const ownerMethods=['wpOwnerAccessAdmin','wpOwnerBootstrap','wpOwnerAnnualLeaveUsage','wpOwnerDispatchRoster','wpOwnerSaveDispatchPerson','wpOwnerDispatchMembers','wpOwnerSaveDispatchMember','wpOwnerDispatchBrief','wpOwnerDispatchHistory','wpOwnerSaveDispatchBrief','wpOwnerSaveEmployee','wpOwnerDeleteJournal','workPulseInitialize','workPulseMigrateLegacy','wpOwnerMaintenance','wpOwnerBackupWorkbook','wpOwnerBackupPlan','wpOwnerPrepareBackupFolder','wpOwnerExportBackupJson','wpOwnerCompareBackupCopies','wpOwnerRestoreIsolation','wpOwnerRecoveryPreview','workPulseInstallDailyBackup','workPulseRemoveDailyBackup','workPulsePauseFieldWrites','workPulseResumeFieldWrites','workPulseDeploymentCheck','workPulseVerifyMonthFiles','wpOwnerMigrationPreflight','workPulseInitializationCheck','wpOwnerMonthIntegrity','workPulseCompareRestoredMonth','wpOwnerSaveCategories','wpOwnerSaveProject','wpOwnerAttendanceConfig','wpOwnerSaveAttendanceConfig','workPulseUpgradeAttendance','wpOwnerSaveAttendanceSchedule'];
 assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/禁止匿名/);
 assert.throws(()=>h.scope.doGet(),/禁止匿名/);
 h.props.WORKPULSE_ACCESS_MODE='domain';
 const before=JSON.stringify([...h.books.values()].map(b=>b.sheets.map(s=>s.rows))),props=JSON.stringify(h.props);
 for(const email of ['','outsider@elsewhere.com','staff@example.com','operator@example.com']){
  h.as(email);
  for(const method of ownerMethods)assert.throws(()=>h.scope[method]({}),/持有帳號/,method+' '+email);
 }
 assert.equal(JSON.stringify([...h.books.values()].map(b=>b.sheets.map(s=>s.rows))),before);
 assert.equal(JSON.stringify(h.props),props);
 h.as('');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/公司網域/);
 h.as('outsider@elsewhere.com');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/公司網域/);
 h.as('staff@example.com');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/固定人員/);
 assert.throws(()=>h.scope.wpSharedSaveJournal(h.entry(p)),/固定人員/);
 h.as('admin@example.com');assert.equal(h.scope.wpSharedBootstrap('2026-11').user.role,'admin');
 assert.equal(h.scope.wpOwnerBootstrap().employees.length,1);
 assert.equal(h.scope.wpSharedSaveJournal(h.entry(p,'2026-12',0,'unified-owner-0001')).ok,true);
 h.effective('staff@example.com');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/持有者身分/);
});
test('unified manual backup configuration does not require installing trigger; invalid existing folder still fails',()=>{
 const h=harness();h.setup();h.scope.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const result=h.scope.workPulseDeploymentCheck();
 assert.equal(result.configurationPassed,true);assert.equal(result.productionVerified,false);assert.equal(result.backupMode,'manual');
 h.props.WORKPULSE_BACKUP_FOLDER_ID=h.props.WORKPULSE_FOLDER_ID;
 assert.equal(h.scope.workPulseDeploymentCheck().configurationPassed,false);
 h.props.WORKPULSE_OPERATOR_EMAIL='operator@example.com';assert.equal(h.scope.workPulseInitializationCheck().canInitialize,false);
});

test('unified read and write RPCs refuse anonymous and external callers even before touching payloads',()=>{
 const h=harness();h.setup();h.scope.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const methods=['doGet','wpSharedBootstrap','wpSharedLoadMonth','wpSharedSaveJournal','wpSharedQueryReport','wpAttendanceLoad','wpAttendanceSave','wpAttendanceRange'];
 for(const email of ['','external@elsewhere.com']){h.as(email);for(const method of methods)assert.throws(()=>h.scope[method]({}),/公司網域/,method);}
 h.as('staff@example.com');for(const method of methods)assert.throws(()=>h.scope[method]({}),/固定人員/,method);
 h.as('admin@example.com');h.effective('external@elsewhere.com');for(const method of methods)assert.throws(()=>h.scope[method]({}),/持有者身分/,method);
});

test('unified legacy delegated operator is never promoted even when configured',()=>{
 const h=harness();h.setup();const person=h.employee();
 h.scope.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';h.props.WORKPULSE_OPERATOR_EMAIL='operator@example.com';
 h.as('operator@example.com');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/固定人員/);
 assert.throws(()=>h.scope.wpOwnerBootstrap(),/持有帳號/);
 h.effective('operator@example.com');assert.throws(()=>h.scope.wpSharedBootstrap('2026-11'),/持有者身分/);
 h.effective('admin@example.com');h.as('staff@example.com');
 const payload={date:'2026-11-23',employeeId:person.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'',expectedRevision:0,requestId:'unified-attendance-01'};
 assert.throws(()=>h.scope.wpAttendanceSave(payload),/固定人員/);
 h.as('admin@example.com');assert.equal(h.scope.wpAttendanceSave({...payload,date:'2026-11-24',requestId:'unified-attendance-02'}).ok,true);
});

test('backup center plan and folder setup are owner-only, idempotent and preserve live index',()=>{
 const h=harness();h.setup();const p=h.employee();h.scope.wpSharedSaveJournal(h.entry(p));
 const before=JSON.stringify(h.scope.wpMonthIndex_(h.control));
 assert.equal(h.scope.wpOwnerBackupPlan().folderConfigured,false);
 h.as('staff@example.com');for(const name of ['wpOwnerBackupPlan','wpOwnerPrepareBackupFolder','wpOwnerExportBackupJson','wpOwnerCompareBackupCopies'])assert.throws(()=>h.scope[name]({}),/持有帳號/);
 h.as('admin@example.com');assert.equal(h.scope.wpOwnerPrepareBackupFolder().created,true);
 const id=h.props.WORKPULSE_BACKUP_FOLDER_ID;assert.equal(h.scope.wpOwnerPrepareBackupFolder().created,false);assert.equal(h.props.WORKPULSE_BACKUP_FOLDER_ID,id);
 assert.deepEqual(Array.from(h.scope.wpOwnerBackupPlan().targets),['control','2026-11']);assert.equal(JSON.stringify(h.scope.wpMonthIndex_(h.control)),before);
 h.props.WORKPULSE_BACKUP_FOLDER_ID=h.props.WORKPULSE_FOLDER_ID;assert.throws(()=>h.scope.wpOwnerBackupPlan(),/不可相同/);assert.throws(()=>h.scope.wpOwnerPrepareBackupFolder(),/不可相同/);
});
test('backup refuses stale pause token before copying and retains exact requested files',()=>{
 const h=harness();h.setup();h.scope.wpOwnerPrepareBackupFolder();const before=h.files.size;
 assert.throws(()=>h.scope.wpOwnerBackupWorkbook({target:'control',requestId:'pause-guard-00001',requiredPausedAt:'2026-11-01T00:00:00Z'}),/停寫狀態/);
 assert.equal(h.files.size,before);
 h.scope.workPulsePauseFieldWrites();const token=h.scope.wpOwnerBackupPlan().pausedAt;
 assert.equal(h.scope.wpOwnerBackupWorkbook({target:'control',requestId:'pause-guard-00001',requiredPausedAt:token}).ok,true);
 h.scope.workPulseResumeFieldWrites();assert.throws(()=>h.scope.wpOwnerBackupWorkbook({target:'control',requestId:'pause-guard-00002',requiredPausedAt:token}),/停寫狀態/);
});
test('JSON values export redacts legacy salary and does not change workbook',()=>{
 const h=harness();h.setup();const p=h.employee();h.scope.wpSharedSaveJournal(h.entry(p));
 const settings=h.control.getSheetByName('AttendanceSettings');settings.appendRow([p.id,'2026-11',987654,22,1,'','']);
 const before=JSON.stringify(settings.rows);
 const out=h.scope.wpOwnerExportBackupJson({target:'control'});assert.equal(out.restoreSupported,false);assert.equal(out.redactedSalaryCells,1);
 assert.equal(out.sheets.find(x=>x.name==='AttendanceSettings').rows[0][2],'');assert.equal(JSON.stringify(settings.rows),before);
 assert.equal(h.scope.wpOwnerExportBackupJson({target:'2026-11'}).format,'workpulse-values-v1');
 assert.throws(()=>h.scope.wpOwnerExportBackupJson({target:'2026-12'}),/沒有資料/);
});

test('unified initialization editor prints safe summary without revealing configured identifiers',()=>{
 const h=harness();h.setup();h.scope.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const logs=[];h.scope.console={log:x=>logs.push(x)};
 const report=h.scope.workPulseInitializationCheck();
 assert.equal(report.canInitialize,true);
 const output=JSON.parse(logs[0]);assert.equal(output.canInitialize,true);assert.equal(output.productionVerified,false);
 assert.ok(output.checks.every(x=>Object.keys(x).sort().join(',')==='key,ok,required'));
 assert.ok(!logs[0].includes(h.props.WORKPULSE_ADMIN_EMAIL));assert.ok(!logs[0].includes(h.props.WORKPULSE_SHEET_ID));
 h.scope.workPulseInitialize();assert.match(logs.at(-1),/初始化完成/);
});

function sharedCodeHarness(){
 const h=harness();h.setup();const p=h.employee();
 h.scope.WP_PORTAL_KIND='unified';Object.assign(h.props,{WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:'fixture-shared-code-123456789',WORKPULSE_SESSION_SIGNING_KEY:'fixture-signing-key-123456789012345678901234567890'});
 h.scope.Utilities.getUuid=randomUUID;
 h.as('');
 return {h,p,token:()=>h.scope.wpAccessBind(p.id,h.scope.wpAccessUnlock(h.props.WORKPULSE_SHARED_ACCESS_CODE).token).token};
}
const sharedReadsAndWrites=['wpSharedBootstrap','wpSharedLoadMonth','wpSharedSaveJournal','wpSharedQueryReport','wpAttendanceLoad','wpAttendanceSave','wpAttendanceRange'];
test('shared-code shell and status expose no data; every employee endpoint denies absent or forged sessions before opening Sheets',()=>{
 const {h}=sharedCodeHarness(),s=h.scope;
 s.SpreadsheetApp.openById=()=>{throw Error('UNEXPECTED SHEETS READ');};
 assert.equal(s.doGet().favicon,'https://xicloudpaycomtw.github.io/WorkPulse/icons/icon-192.png');
 const status=s.wpAccessStatus();assert.equal(status.mode,'shared-code');assert.equal(status.owner,false);assert.match(status.scope,/^[A-Za-z0-9_-]{43}$/);assert.ok(!JSON.stringify(status).includes(h.props.WORKPULSE_SHEET_ID));
 for(const email of ['','staff@example.com','external@elsewhere.com']){
  h.as(email);
  for(const name of sharedReadsAndWrites)for(const token of [undefined,'forged'])assert.throws(()=>s[name]({},token),/工作階段/,name);
 }
 h.effective('external@elsewhere.com');assert.throws(()=>s.doGet(),/持有者身分/);
 assert.throws(()=>s.wpAccessUnlock(h.props.WORKPULSE_SHARED_ACCESS_CODE),/執行身分/);
});
test('shared-code authenticated journal and attendance flows preserve request deduplication, conflicts and integrity',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token();
 const boot=s.wpSharedBootstrap('2026-11',t);assert.equal(boot.user.role,'guest');assert.equal(boot.user.email,'');assert.equal(boot.offlineScope,'');
 const j=h.entry(p);assert.equal(s.wpSharedSaveJournal(j,t).journal.revision,1);
 assert.equal(s.wpSharedSaveJournal(j,t).deduplicated,true);
 assert.throws(()=>s.wpSharedSaveJournal({...j,requestId:'shared-conflict-123'},t),/CONFLICT/);
 assert.equal(s.wpSharedLoadMonth('2026-11',t).journals.length,1);
 assert.throws(()=>s.wpSharedQueryReport({startDate:'2026-11-01',endDate:'2026-11-30'},t),/持有帳號/);
 const a={date:j.date,employeeId:p.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'shared-attendance-123'};
 assert.equal(s.wpAttendanceSave(a,t).row.workedMinutes,480);
 assert.equal(s.wpAttendanceSave(a,t).deduplicated,true);
 assert.throws(()=>s.wpAttendanceSave({...a,requestId:'shared-att-conflict'},t),/CONFLICT/);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id},t).rows.length,1);
 assert.throws(()=>s.wpAttendanceRange({startDate:'2026-11-01',endDate:'2026-11-30',employeeId:p.id},t),/Excel 匯出權限/);
 h.as('admin@example.com');s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:true,expectedRevision:p.revision,requestId:'allow-excel-shared-01'});h.as('');
 assert.equal(s.wpAttendanceRange({startDate:'2026-11-01',endDate:'2026-11-30',employeeId:p.id},t).rows.length,1);
 assert.throws(()=>s.wpAttendanceSave({...a,monthlyWage:123},t),/薪資/);
 const m=h.books.get(s.wpMonthIndex_(h.control)['2026-11']);
 assert.ok(m.getSheetByName('Audit').rows.slice(1).every(row=>/^shared:[a-f0-9]{32}$/.test(row[2])));
 assert.ok(!JSON.stringify([...h.books.values()].map(b=>b.sheets.map(x=>x.rows))).includes(t));
 h.as('admin@example.com');assert.equal(s.wpSharedBootstrap('2026-11').user.role,'admin');
 assert.equal(s.wpSharedBootstrap('2026-11',t).user.role,'guest');
 assert.equal(s.wpOwnerMonthIntegrity({month:'2026-11'}).status,'passed');
});
test('shared-code cannot invoke any privileged endpoint even with a valid token or spoofed owner payload',()=>{
 const {h,token}=sharedCodeHarness(),s=h.scope,t=token();
 const ownerMethods=['wpOwnerAccessAdmin','wpOwnerBootstrap','wpOwnerAnnualLeaveUsage','wpOwnerDispatchRoster','wpOwnerSaveDispatchPerson','wpOwnerDispatchMembers','wpOwnerSaveDispatchMember','wpOwnerDispatchBrief','wpOwnerDispatchHistory','wpOwnerSaveDispatchBrief','wpOwnerSaveEmployee','wpOwnerDeleteJournal','workPulseInitialize','workPulseMigrateLegacy','wpOwnerMaintenance','wpOwnerBackupWorkbook','wpOwnerBackupPlan','wpOwnerPrepareBackupFolder','wpOwnerExportBackupJson','wpOwnerCompareBackupCopies','wpOwnerRestoreIsolation','wpOwnerRecoveryPreview','workPulseInstallDailyBackup','workPulseRemoveDailyBackup','workPulsePauseFieldWrites','workPulseResumeFieldWrites','workPulseDeploymentCheck','workPulseVerifyMonthFiles','wpOwnerMigrationPreflight','workPulseInitializationCheck','wpOwnerMonthIntegrity','workPulseCompareRestoredMonth','wpOwnerSaveCategories','wpOwnerSaveProject','wpOwnerAttendanceConfig','wpOwnerSaveAttendanceConfig','workPulseUpgradeAttendance','wpOwnerSaveAttendanceSchedule'];
 s.SpreadsheetApp.openById=()=>{throw Error('UNEXPECTED SHEETS READ');};
 for(const email of ['','staff@example.com','external@elsewhere.com']){h.as(email);for(const name of ownerMethods)assert.throws(()=>s[name]({email:'admin@example.com',role:'admin',token:t},t),/持有帳號/,name);}
});
test('fixed grant binds once; self creation removed; other employee records never leave backend',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope;
 h.as('admin@example.com');const second=s.wpOwnerSaveEmployee({name:'另一人',active:true,expectedRevision:0,requestId:'employee-add-00002'}).employees.find(x=>x.id!==p.id);
 s.wpSharedSaveJournal(h.entry(second,'2026-11',0,'other-journal-1234'));h.as('');
 const grant=s.wpAccessUnlock(h.props.WORKPULSE_SHARED_ACCESS_CODE);
 assert.equal(grant.people.length,2);assert.equal(typeof s.wpSelfCreateEmployee,'undefined');
 assert.throws(()=>s.wpSharedBootstrap('2026-11',grant.token),/固定操作人員/);
 const t=s.wpAccessBind(p.id,grant.token).token;
 assert.equal(s.wpAccessBind(p.id,grant.token).token,t);
 assert.throws(()=>s.wpAccessBind(second.id,grant.token),/不能切換/);
 assert.throws(()=>s.wpAccessBind(second.id,t),/不能切換/);
 assert.equal(s.wpSharedBootstrap('2026-11',t).store.employees.length,1);
 assert.equal(s.wpSharedLoadMonth('2026-11',t).journals.length,0);
 assert.throws(()=>s.wpSharedQueryReport({startDate:'2026-11-01',endDate:'2026-11-30'},t),/持有帳號/);
 assert.throws(()=>s.wpSharedQueryReport({startDate:'2026-11-01',endDate:'2026-11-30',employeeId:second.id},t),/持有帳號/);
 assert.throws(()=>s.wpSharedSaveJournal(h.entry(second),t),/固定人員/);
 assert.throws(()=>s.wpAttendanceLoad({month:'2026-11',employeeId:second.id},t),/固定人員/);
 assert.throws(()=>s.wpAttendanceRange({startDate:'2026-11-01',endDate:'2026-11-30',employeeId:second.id},t),/固定人員/);
 const att={date:'2026-11-23',employeeId:second.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'other-attendance-123'};
 assert.throws(()=>s.wpAttendanceSave(att,t),/固定人員/);
 h.as('admin@example.com');assert.equal(s.wpSharedLoadMonth('2026-11').journals.length,1);
});
test('shared-code pause blocks every write and rotating the code revokes sessions; delete still requires maintenance window',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token(),j=h.entry(p);
 const saved=s.wpSharedSaveJournal(j,t).journal;
 h.as('admin@example.com');assert.throws(()=>s.wpOwnerDeleteJournal({journalId:saved.id,date:saved.date,expectedRevision:1,requestId:'self-delete-00001'}),/停寫/);
 s.workPulsePauseFieldWrites();h.as('');
 assert.throws(()=>s.wpSharedSaveJournal({...j,requestId:'paused-journal-123'},t),/暫停/);
 assert.throws(()=>s.wpAttendanceSave({date:j.date,employeeId:p.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'paused-attendance-123'},t),/暫停/);
 h.as('admin@example.com');s.workPulseResumeFieldWrites();h.as('');
 h.props.WORKPULSE_SHARED_ACCESS_CODE+='x';for(const name of sharedReadsAndWrites)assert.throws(()=>s[name]({},t),/工作階段/,name);
});
test('unified domain is administrator-only and cannot issue shared-code sessions',()=>{
 const {h,token}=sharedCodeHarness(),s=h.scope,t=token();h.props.WORKPULSE_ACCESS_MODE='domain';h.as('staff@example.com');
 assert.throws(()=>s.wpSharedBootstrap('2026-11'),/固定人員/);assert.throws(()=>s.wpAccessStatus(),/固定人員/);h.as('admin@example.com');assert.equal(s.wpAccessStatus().mode,'domain');
 assert.throws(()=>s.wpAccessUnlock(h.props.WORKPULSE_SHARED_ACCESS_CODE),/未啟用/);
 assert.throws(()=>s.wpAccessBind('other',t),/未啟用/);
 h.as('');assert.throws(()=>s.wpSharedBootstrap('2026-11',t),/公司網域/);
});

test('actual Sheets Date cells for month index, month metadata and attendance date normalize without modifying cells',()=>{
 const h=harness();h.setup();const person=h.employee();
 h.scope.wpSharedSaveJournal(h.entry(person));
 const index=h.control.getSheetByName('MonthIndex'),monthDate=new Date('2026-10-31T16:00:00Z');
 index.rows[1][0]=monthDate;
 const month=h.books.get(index.rows[1][1]),meta=month.getSheetByName('Meta');
 meta.rows.find(r=>r[0]==='month')[1]=monthDate;
 const settings=h.control.getSheetByName('AttendanceSettings');
 settings.appendRow([person.id,monthDate,'',22,1,'','']);
 const result=h.scope.wpAttendanceLoad({month:'2026-11',employeeId:person.id});
 assert.equal(result.month,'2026-11');assert.equal(result.expectedDays,22);
 assert.equal(h.scope.wpOwnerAttendanceConfig({month:'2026-11',employeeId:person.id}).expectedDays,22);
 assert.equal(index.rows[1][0],monthDate);assert.equal(h.scope.wpSharedLoadMonth('2026-11').journals.length,1);
});
test('multi-task journal appends one rectangular range, expands rows and keeps earlier revision',()=>{
 const h=harness();h.setup();const person=h.employee();
 const first=h.scope.wpSharedSaveJournal(h.entry(person)).journal;
 const index=h.control.getSheetByName('MonthIndex'),book=h.books.get(index.rows[1][1]),sheet=book.getSheetByName('Tasks');
 sheet.maxRows=sheet.getLastRow();let writes=0,appends=0;
 const oldGet=sheet.getRange.bind(sheet),oldAppend=sheet.appendRow.bind(sheet);
 sheet.getRange=(...args)=>{const range=oldGet(...args),oldSet=range.setValues;range.setValues=values=>{writes++;return oldSet(values);};return range;};
 sheet.appendRow=(row)=>{appends++;return oldAppend(row);};
 const input=h.entry(person,'2026-11',first.revision,'batch-task-request-01');
 input.tasks=[...input.tasks,...input.tasks.map(t=>({...t,hours:1}))];
 const saved=h.scope.wpSharedSaveJournal(input);
 assert.equal(saved.journal.tasks.length,input.tasks.length);assert.equal(writes,1);assert.equal(appends,0);
 assert.ok(sheet.getMaxRows()>=sheet.getLastRow());assert.ok(sheet.rows.some(r=>r[2]===first.revision));
});

test('actual-only attendance ignores malformed historical schedule without deleting it',()=>{
 const h=harness();h.setup();const person=h.employee();
 h.scope.wpSharedSaveJournal(h.entry(person));
 const meta=h.control.getSheetByName('Meta');const key='attendanceSchedule:'+encodeURIComponent(person.id)+':2026-11';meta.appendRow([key,'{invalid']);
 const old=JSON.stringify(meta.rows);
 assert.throws(()=>h.scope.wpAttendanceLoad({month:'2026-11',employeeId:person.id}),/班表設定損毀/);
 assert.equal(h.scope.wpAttendanceLoad({month:'2026-11',employeeId:person.id,actualOnly:true}).rows.length,0);
 assert.equal(h.scope.wpAttendanceRange({employeeId:person.id,startDate:'2026-11-01',endDate:'2026-11-30',actualOnly:true}).rows.length,0);
 assert.equal(JSON.stringify(meta.rows),old);
});

test('Sheets time cells from 1899 normalize to HH:mm in attendance load, range and duplicate save without modifying existing values',()=>{
 const h=harness();h.setup();const person=h.employee();
 const payload={date:'2026-11-23',employeeId:person.id,dayType:'workday',startTime:'06:30',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'sample',expectedRevision:0,requestId:'time-cell-regression-01'};
 h.scope.wpAttendanceSave(payload);
 const book=h.books.get(h.scope.wpMonthIndex_(h.control)['2026-11']),sheet=book.getSheetByName('Attendance');
 const header=sheet.rows[0],start=header.indexOf('startTime'),end=header.indexOf('endTime');
 const clockA=new Date('1899-12-29T22:30:00Z'),clockB=new Date('1899-12-30T10:00:00Z');
 sheet.rows[1][start]=clockA;sheet.rows[1][end]=clockB;
 const check=r=>{assert.equal(r.startTime,'06:30');assert.equal(r.endTime,'18:00');assert.equal(r.workedMinutes,630);assert.equal(r.overtimeMinutes,150);};
 check(h.scope.wpAttendanceLoad({month:'2026-11',employeeId:person.id,actualOnly:true}).rows[0]);
 check(h.scope.wpAttendanceRange({employeeId:person.id,startDate:'2026-11-01',endDate:'2026-11-30',actualOnly:true}).rows[0]);
 check(h.scope.wpAttendanceSave(payload).row);
 assert.equal(sheet.rows[1][start],clockA);assert.equal(sheet.rows[1][end],clockB);
 const updated=h.scope.wpAttendanceSave({...payload,expectedRevision:1,requestId:'time-cell-regression-02'});check(updated.row);assert.equal(updated.row.revision,2);
});

test('two bound staff can alternate saves without exposing other records; replay and stale revision cannot overwrite newer data',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope;
 h.as('admin@example.com');
 const second=s.wpOwnerSaveEmployee({name:'第二位測試員工',active:true,expectedRevision:0,requestId:'employee-add-00002'}).employees.find(x=>x.id!==p.id);
 h.as('');
 const a=token(),a2=token(),b=s.wpAccessBind(second.id,s.wpAccessUnlock(h.props.WORKPULSE_SHARED_ACCESS_CODE).token).token;
 const j=h.entry(p,'2026-11',0,'two-staff-journal-a1'),k=h.entry(second,'2026-11',0,'two-staff-journal-b1');
 assert.equal(s.wpSharedSaveJournal(j,a).journal.revision,1);
 assert.equal(s.wpSharedSaveJournal(k,b).journal.revision,1);
 assert.equal(s.wpSharedSaveJournal(j,a2).deduplicated,true);
 assert.throws(()=>s.wpSharedSaveJournal({...j,date:'2026-11-24'},a),/CONFLICT/);
 assert.throws(()=>s.wpSharedSaveJournal({...j,expectedRevision:1},a),/CONFLICT/);
 assert.throws(()=>s.wpSharedSaveJournal({...k,requestId:j.requestId},b),/識別碼/);
 assert.equal(s.wpSharedSaveJournal({...j,expectedRevision:1,requestId:'two-staff-journal-a2',note:'新版'},a2).journal.revision,2);
 assert.throws(()=>s.wpSharedSaveJournal(j,a),/CONFLICT/);
 assert.throws(()=>s.wpSharedSaveJournal({...j,requestId:'two-staff-journal-stale'},a),/CONFLICT/);
 const att=(person,key)=>({date:j.date,employeeId:person.id,dayType:'workday',startTime:'08:00',endTime:'17:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:key});
 const x=att(p,'two-staff-attendance-a1'),y=att(second,'two-staff-attendance-b1');
 assert.equal(s.wpAttendanceSave(x,a).row.revision,1);
 assert.equal(s.wpAttendanceSave(y,b).row.revision,1);
 assert.equal(s.wpAttendanceSave(x,a2).deduplicated,true);
 assert.throws(()=>s.wpAttendanceSave({...x,date:'2026-11-24'},a),/CONFLICT/);
 assert.throws(()=>s.wpAttendanceSave({...x,expectedRevision:1},a),/CONFLICT/);
 assert.throws(()=>s.wpAttendanceSave({...y,requestId:x.requestId},b),/識別碼/);
 assert.equal(s.wpAttendanceSave({...x,expectedRevision:1,requestId:'two-staff-attendance-a2',endTime:'18:00'},a2).row.revision,2);
 assert.throws(()=>s.wpAttendanceSave(x,a),/CONFLICT/);
 assert.throws(()=>s.wpAttendanceSave({...x,requestId:'two-staff-attendance-stale'},a),/CONFLICT/);
 for(const [person,t,rev] of [[p,a,2],[second,b,1]]){
  const journals=s.wpSharedLoadMonth('2026-11',t).journals,rows=s.wpAttendanceLoad({month:'2026-11',employeeId:person.id,actualOnly:true},t).rows;
  assert.equal(journals.length,1);assert.equal(journals[0].employeeId,person.id);assert.equal(journals[0].revision,rev);
  assert.equal(rows.length,1);assert.equal(rows[0].employeeId,person.id);assert.equal(rows[0].revision,rev);
 }
 h.as('admin@example.com');assert.equal(s.wpSharedLoadMonth('2026-11').journals.length,2);
 assert.equal(Object.keys(s.wpMonthIndex_(h.control)).length,1);
 assert.equal(s.wpOwnerMonthIntegrity({month:'2026-11'}).status,'passed');
});
test('held script lock prevents both writes from reaching storage; original requests remain retryable',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token(),j=h.entry(p);
 const a={date:j.date,employeeId:p.id,dayType:'workday',startTime:'08:00',endTime:'17:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'held-lock-attendance'};
 const lock=s.LockService.getScriptLock(),before=JSON.stringify([...h.books.values()].map(b=>b.sheets.map(x=>x.rows)));
 lock.waitLock(20000);
 try{assert.throws(()=>s.wpSharedSaveJournal(j,t),/already locked/);assert.throws(()=>s.wpAttendanceSave(a,t),/already locked/);assert.equal(JSON.stringify([...h.books.values()].map(b=>b.sheets.map(x=>x.rows))),before);}finally{lock.releaseLock();}
 assert.equal(s.wpSharedSaveJournal(j,t).journal.revision,1);assert.equal(s.wpAttendanceSave(a,t).row.revision,1);
});

test('restore isolation rejects all live references before opening candidate months, then accepts independent copies without writing',()=>{
 const h=harness();h.setup();const p=h.employee(),s=h.scope;
 s.wpSharedSaveJournal(h.entry(p));s.wpSharedSaveJournal(h.entry(p,'2026-12',0,'restore-second-month'));
 const live=s.wpMonthIndex_(h.control),folder=s.DriveApp.createFolder('restore');
 const restored=h.files.get(h.control.getId()).makeCopy('restore-control',folder);
 const id=restored.getId(),book=h.books.get(id),index=book.getSheetByName('MonthIndex');
 const before=JSON.stringify([...h.books.values()].map(b=>b.sheets.map(s=>s.rows)));
 assert.throws(()=>s.wpOwnerRestoreIsolation({controlId:h.control.getId()}),/不可使用現行/);
 assert.throws(()=>s.wpOwnerRestoreIsolation({controlId:id}),/禁止部署/);
 assert.equal(JSON.stringify([...h.books.values()].map(b=>b.sheets.map(s=>s.rows))),before);
 for(const row of index.rows.slice(1))row[1]=h.files.get(live[row[0]]).makeCopy('restore-'+row[0],folder).getId();
 const after=JSON.stringify([...h.books.values()].map(b=>b.sheets.map(s=>s.rows))),r=s.wpOwnerRestoreIsolation({controlId:id});
 assert.equal(r.readOnly,true);assert.equal(r.productionVerified,false);assert.equal(r.indexDisjoint,true);assert.equal(r.totalIndexed,2);assert.equal(r.checked,2);assert.equal(r.ok,true);
 assert.equal(JSON.stringify([...h.books.values()].map(b=>b.sheets.map(s=>s.rows))),after);
 const original=index.rows[1][1];index.rows[1][1]=index.rows[2][1];assert.throws(()=>s.wpOwnerRestoreIsolation({controlId:id}),/禁止部署/);
 index.rows[1][1]=id;assert.throws(()=>s.wpOwnerRestoreIsolation({controlId:id}),/禁止部署/);
 index.rows[1][1]=original;h.books.get(original).getSheetByName('Meta').rows.find(r=>r[0]==='month')[1]='2025-01';
 assert.equal(s.wpOwnerRestoreIsolation({controlId:id}).ok,false);
 h.as('staff@example.com');assert.throws(()=>s.wpOwnerRestoreIsolation({controlId:id}),/持有帳號/);
});
test('restore isolation is bounded to 12 months and rejects live ID even outside first page',()=>{
 const h=harness();h.setup();const p=h.employee(),s=h.scope;
 s.wpSharedSaveJournal(h.entry(p));const live=s.wpMonthIndex_(h.control)['2026-11'];
 const folder=s.DriveApp.createFolder('restore'),id=h.files.get(h.control.getId()).makeCopy('restore-control',folder).getId(),index=h.books.get(id).getSheetByName('MonthIndex');
 index.rows.splice(1);
 for(let i=1;i<=13;i++){
  const month=i===13?'2027-01':'2026-'+String(i).padStart(2,'0'),copy=h.files.get(live).makeCopy('restore-'+month,folder).getId();
  h.books.get(copy).getSheetByName('Meta').rows.find(r=>r[0]==='month')[1]=month;index.appendRow([month,copy,'']);
 }
 const r=s.wpOwnerRestoreIsolation({controlId:id});assert.equal(r.checked,12);assert.equal(r.nextFromMonth,'2026-01');assert.equal(r.ok,true);
 const next=s.wpOwnerRestoreIsolation({controlId:id,fromMonth:r.nextFromMonth});assert.equal(next.checked,1);assert.equal(next.nextFromMonth,'');assert.equal(next.ok,true);
 index.rows[1][1]=live;assert.throws(()=>s.wpOwnerRestoreIsolation({controlId:id}),/禁止部署/);
});


test('Excel authorization defaults closed, is live, owner-only and never widens fixed employee scope',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token(),input={employeeId:p.id,startDate:'2026-11-01',endDate:'2026-11-30',actualOnly:true};
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true},t).canExportExcel,false);
 assert.throws(()=>s.wpAttendanceRange(input,t),/Excel 匯出權限/);
 assert.throws(()=>s.wpAttendanceRange({...input,authorizeOnly:true},t),/Excel 匯出權限/);
 assert.throws(()=>s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:true,expectedRevision:p.revision,requestId:'spoof-excel-0001'},t),/持有帳號/);
 h.as('admin@example.com');
 const second=s.wpOwnerSaveEmployee({name:'會計測試',active:true,expectedRevision:0,requestId:'excel-second-person-01'}).employees.find(x=>x.id!==p.id);
 assert.equal(second.canExportExcel,false);
 assert.equal(s.wpAttendanceRange({...input,employeeId:second.id}).rows.length,0);
 const allowed=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:true,expectedRevision:p.revision,requestId:'excel-allow-0001'}).employees.find(x=>x.id===p.id);
 assert.equal(allowed.canExportExcel,true);
 assert.throws(()=>s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:'true',expectedRevision:allowed.revision,requestId:'excel-bad-type-01'}),/版本無效/);
 h.as('');
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true},t).canExportExcel,true);
 assert.equal(s.wpAttendanceRange(input,t).rows.length,0);
 assert.equal(s.wpAttendanceRange({...input,authorizeOnly:true},t).authorized,true);
 assert.throws(()=>s.wpAttendanceRange({...input,employeeId:second.id},t),/固定人員/);
 assert.throws(()=>s.wpAttendanceRange({...input,employeeId:second.id,authorizeOnly:true},t),/固定人員/);
 h.as('admin@example.com');
 const revoked=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:false,expectedRevision:allowed.revision,requestId:'excel-revoke-0001'}).employees.find(x=>x.id===p.id);
 assert.equal(revoked.canExportExcel,false);
 h.as('');
 assert.throws(()=>s.wpAttendanceRange({...input,authorizeOnly:true},t),/Excel 匯出權限/);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true},t).canExportExcel,false);
 h.as('admin@example.com');
 const regrant=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:true,expectedRevision:revoked.revision,requestId:'excel-regrant-01'}).employees.find(x=>x.id===p.id);
 const inactive=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:false,canExportExcel:true,expectedRevision:regrant.revision,requestId:'excel-disable-01'}).employees.find(x=>x.id===p.id);
 assert.equal(inactive.canExportExcel,false);
 h.as('');assert.throws(()=>s.wpAttendanceRange(input,t),/停用/);
});
test('legacy anonymous range is denied while attendance remains readable',()=>{
 const h=harness();h.setup();const p=h.employee();h.as('');
 assert.equal(h.scope.wpAttendanceLoad({employeeId:p.id,month:'2026-11',actualOnly:true}).canExportExcel,false);
 assert.throws(()=>h.scope.wpAttendanceRange({employeeId:p.id,startDate:'2026-11-01',endDate:'2026-11-30'}),/Excel 匯出權限/);
});

test('owner roster batches permission reads and duplicate grants still fail closed',()=>{
 const h=harness();h.setup();const s=h.scope;
 const people=Array.from({length:20},(_,i)=>s.wpOwnerSaveEmployee({name:'效能測試'+i,active:true,canExportExcel:i%2===0,expectedRevision:0,requestId:'perf-roster-'+String(i).padStart(4,'0')}).employees.find(p=>p.name==='效能測試'+i));
 const meta=h.control.getSheetByName('Meta');meta.appendRow([s.wpExcelPermissionKey_(people[0].id),true]);
 const read=meta.getRange.bind(meta);let calls=0;meta.getRange=(...args)=>{calls++;return read(...args);};
 const roster=s.wpOwnerPeopleWithExcel_(h.control);
 assert.equal(calls,1);assert.equal(roster.length,20);
 assert.equal(roster.find(p=>p.id===people[0].id).canExportExcel,false);
 assert.equal(roster.find(p=>p.id===people[2].id).canExportExcel,true);
 assert.equal(roster.find(p=>p.id===people[1].id).canExportExcel,false);
 console.log('PERF owner permission roster: 20 active people; Meta reads 20 -> '+calls+' (mocked read count)');
});
test('new leave identifiers are accepted by server without schema change',()=>{
 const h=harness();h.setup();const p=h.employee();
 const leaves=['menstrual','compensatory','marriage','bereavement','maternity','prenatal','paternity','familyCare','occupational','pregnancyRest','parental'];
 leaves.forEach((leaveType,i)=>{
  const date='2026-11-'+String(i+1).padStart(2,'0');
  const result=h.scope.wpAttendanceSave({employeeId:p.id,date,dayType:'workday',startTime:'',endTime:'',breakMinutes:0,leaveType,leaveMinutes:120,expectedRevision:0,requestId:'new-leave-'+String(i).padStart(4,'0')});
  assert.equal(result.row.leaveType,leaveType);assert.equal(result.row.leaveMinutes,120);
 });
});

test('owner employment profile uses existing Meta, preserves old clients, guards revision and rejects duplicate records',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token();
 assert.throws(()=>s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,expectedRevision:p.revision,requestId:'hire-denied-0001',employmentProfile:{hireDate:'2024-06-01',continuousFullTimeConfirmed:true}},t),/持有帳號/);
 h.as('admin@example.com');
 const payload={id:p.id,name:p.name,active:true,expectedRevision:p.revision,requestId:'hire-update-0001',employmentProfile:{hireDate:'2024-06-01',continuousFullTimeConfirmed:true}};
 const saved=s.wpOwnerSaveEmployee(payload).employees.find(x=>x.id===p.id);
 assert.equal(saved.hireDate,'2024-06-01');assert.equal(saved.continuousFullTimeConfirmed,true);
 assert.equal(s.wpOwnerBootstrap().employmentProfileVersion,1);
 const meta=h.control.getSheetByName('Meta'),employees=h.control.getSheetByName('Employees');
 assert.equal(employees.rows[0].length,9);
 assert.equal(meta.rows.filter(r=>r[0]===s.wpEmploymentKey_(p.id)).length,1);
 assert.equal(s.wpOwnerSaveEmployee(payload).deduplicated,true);
 assert.throws(()=>s.wpOwnerSaveEmployee({...payload,requestId:'hire-conflict-001'}),/CONFLICT/);
 for(const employmentProfile of [{hireDate:'2026-02-30',continuousFullTimeConfirmed:true},{hireDate:'',continuousFullTimeConfirmed:true},{hireDate:'2024-01-01',continuousFullTimeConfirmed:'true'}])assert.throws(()=>s.wpOwnerSaveEmployee({...payload,expectedRevision:saved.revision,requestId:'hire-invalid-0001',employmentProfile}),/日期|到職|不存在/);
 const old=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,expectedRevision:saved.revision,requestId:'hire-legacy-0001'}).employees.find(x=>x.id===p.id);
 assert.equal(old.hireDate,'2024-06-01');assert.equal(old.continuousFullTimeConfirmed,true);
 h.as('');const data=s.wpAttendanceLoad({employeeId:p.id,month:'2026-11',actualOnly:true},t);
 assert.equal(JSON.stringify(data).includes('2024-06-01'),false);
 h.as('admin@example.com');meta.appendRow([s.wpEmploymentKey_(p.id),JSON.stringify(payload.employmentProfile)]);
 assert.equal(s.wpOwnerBootstrap().employees.find(x=>x.id===p.id).employmentProfileIssue,true);
 assert.throws(()=>s.wpOwnerSaveEmployee({...payload,expectedRevision:old.revision,requestId:'hire-duplicate-001'}),/到職資料設定異常/);
});

test('annual leave usage is owner-only, bounded and recomputed from current cross-month records',()=>{
 const h=harness();h.setup();const p=h.employee(),s=h.scope;
 const saved=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,expectedRevision:p.revision,requestId:'leave-usage-profile-01',employmentProfile:{hireDate:'2024-06-01',continuousFullTimeConfirmed:true}}).employees.find(x=>x.id===p.id);
 const q={employeeId:p.id,expectedRevision:saved.revision,startDate:'2026-11-01',endDate:'2026-12-08'};
 const save=(date,leaveMinutes,expectedRevision,requestId)=>s.wpAttendanceSave({employeeId:p.id,date,dayType:'workday',startTime:'',endTime:'',breakMinutes:0,leaveType:'annual',leaveMinutes,expectedRevision,requestId});
 save('2026-11-02',480,0,'leave-usage-save-01');
 const first=s.wpOwnerAnnualLeaveUsage(q);assert.equal(first.recordedMinutes,480);assert.equal(first.missingMonths.join(','),'2026-12');
 save('2026-12-01',120,0,'leave-usage-save-02');
 assert.equal(s.wpOwnerAnnualLeaveUsage(q).recordedMinutes,600);
 save('2026-11-02',240,1,'leave-usage-save-03');
 assert.equal(s.wpOwnerAnnualLeaveUsage(q).recordedMinutes,360);
 assert.throws(()=>s.wpOwnerAnnualLeaveUsage({...q,expectedRevision:0}),/版本/);
 assert.throws(()=>s.wpOwnerAnnualLeaveUsage({...q,startDate:'2024-06-01'}),/366/);
 h.as('');assert.throws(()=>s.wpOwnerAnnualLeaveUsage(q),/持有帳號|雙重身分/);
});

test('dispatch roster is primary-owner-only, company-scoped and independent of login and employee records',()=>{
 const h=harness();h.setup();const p=h.employee(),s=h.scope,meta=h.control.getSheetByName('Meta');
 const q={companyId:'dian'},save={...q,name:'點石成金測試人員',active:true,expectedRevision:0,requestId:'dispatch-roster-0001'};
 assert.equal(s.wpOwnerDispatchRoster(q).revision,0);
 assert.throws(()=>s.wpOwnerDispatchRoster({companyId:'jie'}),/公司範圍/);
 assert.throws(()=>s.wpOwnerSaveDispatchPerson({...save,companyId:'third'}),/公司範圍/);
 const first=s.wpOwnerSaveDispatchPerson(save),id=first.people[0].id;
 assert.equal(first.revision,1);assert.equal(first.people.length,1);
 assert.equal(s.wpOwnerSaveDispatchPerson(save).revision,1);
 assert.throws(()=>s.wpOwnerSaveDispatchPerson({...save,name:'其他'}),/識別碼/);
 assert.throws(()=>s.wpOwnerSaveDispatchPerson({...save,requestId:'dispatch-roster-0002'}),/CONFLICT/);
 assert.throws(()=>s.wpOwnerSaveDispatchPerson({...save,expectedRevision:1,requestId:'dispatch-roster-0003'}),/重複/);
 assert.throws(()=>s.wpOwnerSaveDispatchPerson({...save,name:'甲、乙',expectedRevision:1,requestId:'dispatch-roster-0004'}),/名稱無效/);
 const next=s.wpOwnerSaveDispatchPerson({...save,id,active:false,expectedRevision:1,requestId:'dispatch-roster-0005'});
 assert.equal(next.revision,2);assert.equal(next.people[0].id,id);assert.equal(next.people[0].active,false);
 assert.equal(s.wpOwnerBootstrap().employees.length,1);assert.equal(s.wpOwnerBootstrap().employees[0].id,p.id);
 assert.equal(JSON.stringify(s.wpOwnerBootstrap()).includes('點石成金測試人員'),false);
 h.as('staff@example.com');assert.throws(()=>s.wpOwnerDispatchRoster(q),/持有帳號/);assert.throws(()=>s.wpOwnerSaveDispatchPerson(save),/持有帳號/);
 h.as('admin@example.com');h.effective('staff@example.com');assert.throws(()=>s.wpOwnerDispatchRoster(q),/持有帳號/);
 h.effective('admin@example.com');meta.appendRow([s.WP_DISPATCH_ROSTER_KEY,'bad']);
 assert.throws(()=>s.wpOwnerDispatchRoster(q),/名單重複/);assert.throws(()=>s.wpOwnerSaveDispatchPerson({...save,expectedRevision:2,requestId:'dispatch-roster-0006'}),/名單重複/);
});

test('dispatch brief stores date snapshots, lists month and rejects conflicts, wrong company and unauthorized callers',()=>{
 const h=harness();h.setup();const s=h.scope,q={companyId:'dian'},draft={date:'2026-12-09',duration:'full',location:'工地',tasks:[{work:'放樣',people:'甲、乙'}],note:'備註'};
 const payload={...q,draft,expectedRevision:0,requestId:'dispatch-brief-0001'};
 assert.equal(s.wpOwnerDispatchBrief({...q,date:draft.date}).revision,0);
 const a=s.wpOwnerSaveDispatchBrief(payload);assert.equal(a.revision,1);assert.equal(a.draft.tasks[0].people,'甲、乙');
 assert.equal(s.wpOwnerSaveDispatchBrief(payload).revision,1);
 assert.throws(()=>s.wpOwnerSaveDispatchBrief({...payload,draft:{...draft,note:'變更'}}),/識別碼/);
 assert.throws(()=>s.wpOwnerSaveDispatchBrief({...payload,requestId:'dispatch-brief-0002'}),/CONFLICT/);
 const b=s.wpOwnerSaveDispatchBrief({...payload,draft:{...draft,note:'更新'},expectedRevision:1,requestId:'dispatch-brief-0003'});
 assert.equal(b.revision,2);assert.equal(s.wpOwnerDispatchBrief({...q,date:draft.date}).draft.note,'更新');
 assert.equal(s.wpOwnerDispatchHistory({...q,month:'2026-12'}).records[0].taskCount,1);
 assert.equal(s.wpOwnerDispatchHistory({...q,month:'2026-11'}).records.length,0);
 assert.throws(()=>s.wpOwnerSaveDispatchBrief({...payload,companyId:'jie'}),/公司範圍/);
 assert.throws(()=>s.wpOwnerDispatchBrief({...q,date:'2026-02-30'}),/日期/);
 assert.throws(()=>s.wpOwnerSaveDispatchBrief({...payload,draft:{...draft,tasks:[]}}),/格式/);
 h.as('staff@example.com');for(const fn of [()=>s.wpOwnerDispatchBrief({...q,date:draft.date}),()=>s.wpOwnerDispatchHistory({...q,month:'2026-12'}),()=>s.wpOwnerSaveDispatchBrief(payload)])assert.throws(fn,/持有帳號/);
 h.as('admin@example.com');h.control.getSheetByName('Meta').appendRow([s.WP_DISPATCH_BRIEF_PREFIX+draft.date,'bad']);
 assert.throws(()=>s.wpOwnerDispatchBrief({...q,date:draft.date}),/日期重複/);
 assert.throws(()=>s.wpOwnerDispatchHistory({...q,month:'2026-12'}),/日期重複/);
});

test('dispatch membership is staged, scoped, exact verified identity only and revocable without changing owner data access',()=>{
 const h=harness();h.setup();const s=h.scope,q={companyId:'dian'};
 const person=s.wpOwnerSaveDispatchPerson({...q,name:'公務人員',active:true,expectedRevision:0,requestId:'member-roster-0001'}).people[0];
 const input={...q,personId:person.id,email:' STAFF@EXAMPLE.COM ',role:'editor',expectedRevision:0,requestId:'member-grant-0001'};
 assert.equal(s.wpOwnerDispatchMembers(q).revision,0);
 assert.throws(()=>s.wpOwnerSaveDispatchMember({...input,email:'staff@outside.com'}),/網域/);
 assert.throws(()=>s.wpOwnerSaveDispatchMember({...input,email:'admin@example.com'}),/持有者/);
 const saved=s.wpOwnerSaveDispatchMember(input);
 assert.equal(saved.activation,'staged');assert.equal(saved.people[0].email,'staff@example.com');assert.equal(saved.revision,1);
 assert.equal(s.wpOwnerSaveDispatchMember(input).revision,1);
 assert.throws(()=>s.wpOwnerSaveDispatchMember({...input,role:'viewer'}),/識別碼/);
 assert.throws(()=>s.wpOwnerSaveDispatchMember({...input,requestId:'member-grant-0002'}),/CONFLICT/);
 h.props.WORKPULSE_ACCESS_MODE='domain';s.WP_PORTAL_KIND='unified';
 h.as('staff@example.com');
 const own=s.wpDispatchIdentityCheck({...q,email:'admin@example.com',role:'owner',token:'fake'});
 assert.equal(own.status,'staged');assert.equal(own.role,'editor');assert.equal(Object.hasOwn(own,'email'),false);assert.equal(Object.hasOwn(own,'personId'),false);
 assert.throws(()=>s.wpOwnerDispatchMembers(q),/持有帳號/);
 assert.throws(()=>s.wpOwnerDispatchBrief({...q,date:'2026-12-09'}),/持有帳號/);
 h.as('other@example.com');assert.equal(s.wpDispatchIdentityCheck({...q,email:'staff@example.com'}).status,'not-assigned');
 h.as('');assert.equal(s.wpDispatchIdentityCheck({...q,email:'staff@example.com'}).status,'unverified');
 h.as('staff@example.com');h.effective('staff@example.com');assert.throws(()=>s.wpDispatchIdentityCheck(q),/資料持有者/);
 h.effective('admin@example.com');h.as('admin@example.com');
 s.wpOwnerSaveDispatchPerson({...q,id:person.id,name:person.name,active:false,expectedRevision:1,requestId:'member-roster-0002'});
 h.as('staff@example.com');assert.equal(s.wpDispatchIdentityCheck(q).status,'not-assigned');
 h.as('admin@example.com');const disabled=s.wpOwnerSaveDispatchMember({...input,role:'disabled',expectedRevision:1,requestId:'member-grant-0003'});
 assert.equal(disabled.people[0].role,'disabled');assert.equal(disabled.people[0].active,false);
 assert.throws(()=>s.wpDispatchIdentityCheck({companyId:'jie'}),/公司範圍/);
});

test('正式角色模式直接驗證核心 RPC：角色聯集、最小權限、版本衝突與即時撤權',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope;
 h.as('admin@example.com');
 const second=s.wpOwnerSaveEmployee({name:'角色隔離測試',active:true,expectedRevision:0,requestId:'core-role-second-001'}).employees.find(x=>x.id!==p.id);
 Object.assign(h.props,{WORKPULSE_PAIRING_MODE:'personal-v1',WORKPULSE_ROLE_MODE:'core-v1',WORKPULSE_COMPANY_ID:'jie',WORKPULSE_PAIRING_TARGET:p.id});
 const setRole=(roles,grants,expectedRevision,active=true)=>{
  h.as('admin@example.com');
  h.props.WORKPULSE_CORE_ROLE_INPUT=JSON.stringify({personId:p.id,roles,grants,expectedRevision,active});
  return s.wpSaveCoreRole_();
 };
 s.wpPreparePersonalPairing_();const code=h.props.WORKPULSE_PAIRING_DISPLAY_CODE;h.as('');
 const grant=s.wpAccessUnlock(code),t=s.wpAccessBind(p.id,grant.token).token;
 assert.throws(()=>s.wpSharedBootstrap('2026-11',t),/角色授權/);
 assert.throws(()=>s.wpSaveCoreRole_(),/持有帳號/);
 assert.equal(setRole(['journal-editor'],[],0).revision,1);
 h.as('');
 assert.equal(s.wpSharedSaveJournal(h.entry(p),t).journal.revision,1);
 assert.equal(s.wpSharedLoadMonth('2026-11',t).journals.length,1);
 assert.throws(()=>s.wpSharedSaveJournal({...h.entry(second),requestId:'cross-person-001'},t),/固定人員/);
 const a={date:'2026-11-23',employeeId:p.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'core-attendance-001'};
 assert.throws(()=>s.wpAttendanceLoad({month:'2026-11',employeeId:p.id},t),/功能權限/);
 assert.throws(()=>s.wpAttendanceSave(a,t),/功能權限/);
 assert.throws(()=>setRole([],['attendance.write.self'],1),/對應讀取/);
 assert.throws(()=>setRole(['staff'],[],0),/CONFLICT/);
 assert.throws(()=>setRole(['operations-manager'],[],1),/不存在/);
 assert.equal(setRole(['journal-editor','attendance-editor'],[],1).revision,2);
 h.as('');assert.equal(s.wpAttendanceSave(a,t).row.workedMinutes,480);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id},t).rows.length,1);
 assert.throws(()=>s.wpAttendanceLoad({month:'2026-11',employeeId:second.id},t),/固定人員/);
 assert.throws(()=>s.wpAttendanceRange({startDate:'2026-11-01',endDate:'2026-11-30',employeeId:p.id},t),/Excel 匯出權限/);
 assert.throws(()=>s.wpSharedQueryReport({startDate:'2026-11-01',endDate:'2026-11-30'},t),/持有帳號/);
 assert.equal(setRole(['attendance-editor'],[],2).revision,3);
 h.as('');
 assert.equal(s.wpSharedBootstrap('2026-11',t).store.journals.length,0);
 assert.throws(()=>s.wpSharedLoadMonth('2026-11',t),/功能權限/);
 assert.throws(()=>s.wpSharedSaveJournal({...h.entry(p),expectedRevision:1,requestId:'role-denied-update-001'},t),/功能權限/);
 assert.equal(setRole([],[],3,false).revision,4);
 h.as('');assert.throws(()=>s.wpAttendanceLoad({month:'2026-11',employeeId:p.id},t),/角色授權/);
 h.props.WORKPULSE_COMPANY_ID='dian';assert.throws(()=>s.wpSharedBootstrap('2026-11',t),/工作階段無效/);
 h.props.WORKPULSE_COMPANY_ID='jie';h.as('admin@example.com');
 assert.equal(s.wpSharedLoadMonth('2026-11').journals.length,1);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id}).rows.length,1);
});

test('逐人配對員工停用再啟用，舊裝置及未用配對碼均不得復活',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope;h.as('admin@example.com');
 s.wpOwnerSaveEmployee({name:'保留在職員工',active:true,expectedRevision:0,requestId:'personal-roster-second'});
 Object.assign(h.props,{WORKPULSE_PAIRING_MODE:'personal-v1',WORKPULSE_COMPANY_ID:'jie',WORKPULSE_PAIRING_TARGET:p.id});
 s.wpPreparePersonalPairing_();let code=h.props.WORKPULSE_PAIRING_DISPLAY_CODE;h.as('');
 const g=s.wpAccessUnlock(code),t=s.wpAccessBind(p.id,g.token).token;
 h.as('admin@example.com');s.wpPreparePersonalPairing_();code=h.props.WORKPULSE_PAIRING_DISPLAY_CODE;
 const disabled=s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:false,expectedRevision:p.revision,requestId:'personal-disable-001'}).employees.find(x=>x.id===p.id);
 h.as('');assert.throws(()=>s.wpSharedBootstrap('2026-11',t),/撤銷/);
 assert.throws(()=>s.wpAccessUnlock(code),/不正確/);
 h.as('admin@example.com');
 s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,expectedRevision:disabled.revision,requestId:'personal-enable-001'});
 h.as('');assert.throws(()=>s.wpSharedBootstrap('2026-11',t),/撤銷/);assert.throws(()=>s.wpAccessBind(p.id,g.token),/指定員工/);
});

test('正式站內身分管理 RPC 僅限雙重驗證持有者，配對明碼只回傳一次',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope;h.as('admin@example.com');
 const disabledStatus=s.wpOwnerAccessAdmin({action:'status'});assert.equal(disabledStatus.enabled,false);assert.equal(disabledStatus.setupState,'personal-required');assert.equal(disabledStatus.people[0].id,p.id);assert.equal(disabledStatus.people[0].role,null);assert.equal(disabledStatus.devices.length,0);
 const originalCode=h.props.WORKPULSE_SHARED_ACCESS_CODE;
 h.props.WORKPULSE_SHARED_ACCESS_CODE='invalid';
 const invalid=s.wpOwnerAccessAdmin({action:'status'});assert.equal(invalid.setupState,'shared-config-invalid');assert.equal(invalid.people[0].id,p.id);assert.equal(invalid.enabled,false);assert.ok(!JSON.stringify(invalid).includes(originalCode));
 h.props.WORKPULSE_SHARED_ACCESS_CODE=originalCode;
 h.props.WORKPULSE_ACCESS_MODE='domain';assert.equal(s.wpOwnerAccessAdmin({action:'status'}).setupState,'domain-only');h.props.WORKPULSE_ACCESS_MODE='shared-code';
 h.props.WORKPULSE_PAIRING_MODE='personal-v1';assert.equal(s.wpOwnerAccessAdmin({action:'status'}).setupState,'roles-required');
 Object.assign(h.props,{WORKPULSE_PAIRING_MODE:'personal-v1',WORKPULSE_ROLE_MODE:'core-v1',WORKPULSE_COMPANY_ID:'jie'});
 assert.throws(()=>s.wpOwnerAccessAdmin({action:'status',verified:true}),/請求無效/);
 assert.throws(()=>s.wpOwnerAccessAdmin({action:'wpPrimaryOwnerAssert_'}),/請求無效/);
 const snapshot=s.wpOwnerAccessAdmin({action:'status'});assert.deepEqual(JSON.parse(s.wpOwnerAccessAdmin({action:'status',format:'json-v1'})),JSON.parse(JSON.stringify(snapshot)));assert.equal(snapshot.enabled,true);assert.equal(snapshot.rolesEnabled,true);assert.equal(snapshot.setupState,'ready');assert.equal(snapshot.people[0].role,null);
 const role={personId:p.id,roles:['staff'],grants:[],expectedRevision:0,active:true};
 assert.equal(s.wpOwnerAccessAdmin({action:'role',role}).revision,1);
 assert.throws(()=>s.wpOwnerAccessAdmin({action:'role',role}),/CONFLICT/);
 const pair=s.wpOwnerAccessAdmin({action:'pair',personId:p.id});assert.match(pair.code,/^[A-Za-z0-9_-]{43}$/);
 assert.ok(!h.props.WORKPULSE_PAIRING_DISPLAY_CODE);assert.ok(!JSON.stringify(s.wpOwnerAccessAdmin({action:'status'})).includes(pair.code));
 h.as('');const grant=s.wpAccessUnlock(pair.code),bound=s.wpAccessBind(p.id,grant.token);
 for(const input of [{action:'status'},{action:'pair',personId:p.id},{action:'role',role},{action:'revoke',deviceId:s.wpCodeSessionVerify_(bound.token).nonce}])assert.throws(()=>s.wpOwnerAccessAdmin(input,bound.token),/持有帳號/);
 h.as('admin@example.com');h.effective('other@example.com');assert.throws(()=>s.wpOwnerAccessAdmin({action:'status'}),/持有帳號/);h.effective('admin@example.com');
 const data=s.wpOwnerAccessAdmin({action:'status'});assert.equal(data.devices.length,1);assert.equal(data.people[0].role.revision,1);
 assert.ok(!JSON.stringify(data).includes(bound.token));
 assert.equal(s.wpOwnerAccessAdmin({action:'revoke',deviceId:data.devices[0].deviceId}).revoked,true);
 h.as('');assert.throws(()=>s.wpSharedBootstrap('2026-11',bound.token),/撤銷/);
});

test('DS employee dispatch role reads and writes only dian day snapshots, with live role revocation and owner boundaries',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope;h.as('admin@example.com');
 const second=s.wpOwnerSaveEmployee({name:'工作交代唯讀',active:true,expectedRevision:0,requestId:'dispatch-viewer-roster'}).employees.find(x=>x.id!==p.id);
 Object.assign(h.props,{WORKPULSE_PAIRING_MODE:'personal-v1',WORKPULSE_ROLE_MODE:'core-v1',WORKPULSE_COMPANY_ID:'dian'});
 const q={companyId:'dian'},date='2026-12-16';
 const role=(person,roles,expectedRevision,active=true,grants=[])=>{h.as('admin@example.com');return s.wpOwnerAccessAdmin({action:'role',role:{personId:person.id,roles,grants,expectedRevision,active}});};
 const pair=person=>{h.as('admin@example.com');const code=s.wpOwnerAccessAdmin({action:'pair',personId:person.id}).code;h.as('');return s.wpAccessBind(person.id,s.wpAccessUnlock(code).token).token;};
 assert.throws(()=>role(p,['staff'],0),/角色不存在/);
 assert.throws(()=>role(p,[],0,true,['dispatch.write']),/對應讀取/);
 assert.equal(role(p,['dispatch-editor'],0).revision,1);assert.equal(role(second,['dispatch-viewer'],0).revision,1);
 h.as('admin@example.com');
 s.wpOwnerSaveDispatchPerson({...q,name:'工作人員甲',active:true,expectedRevision:0,requestId:'ds-work-roster-01'});
 const editor=pair(p),viewer=pair(second);
 const draft={date,duration:'full',location:'合成工程現場',tasks:[{work:'測試工作',people:'工作人員甲'}],note:''};
 const save={...q,action:'save',draft,expectedRevision:0,requestId:'ds-brief-save-001'};
 const read={...q,action:'read',date};
 assert.throws(()=>s.wpDispatchAccess(read),/憑證/);
 assert.throws(()=>s.wpDispatchAccess({...read,companyId:'jie'},editor),/公司範圍/);
 assert.throws(()=>s.wpDispatchAccess({...read,verified:true},editor),/請求無效/);
 assert.equal(s.wpDispatchAccess({...q,action:'roster'},viewer).people.length,1);
 assert.equal(s.wpDispatchAccess(read,viewer).revision,0);
 assert.throws(()=>s.wpDispatchAccess(save,viewer),/功能權限/);
 assert.equal(s.wpDispatchAccess(save,editor).revision,1);assert.equal(s.wpDispatchAccess(save,editor).revision,1);
 assert.equal(s.wpDispatchAccess(read,viewer).draft.location,draft.location);
 assert.equal(s.wpDispatchAccess({...q,action:'history',month:'2026-12'},viewer).records.length,1);
 assert.throws(()=>s.wpDispatchAccess({...save,requestId:'ds-brief-stale-01'},editor),/CONFLICT/);
 assert.throws(()=>s.wpOwnerSaveDispatchBrief(save,editor),/持有帳號/);
 const bootstrap=s.wpSharedBootstrap('2026-12',editor);
 assert.equal(bootstrap.user.company,'dian');assert.deepEqual(Array.from(bootstrap.user.capabilities).sort(),['dispatch.read','dispatch.write']);
 assert.equal(bootstrap.store.employees.length,1);assert.equal(bootstrap.store.employees[0].id,p.id);
 assert.equal(bootstrap.store.journals.length,0);assert.equal(bootstrap.store.projects.length,0);assert.equal(bootstrap.store.categories.length,0);
 assert.deepEqual(Array.from(s.wpSharedBootstrap('2026-12',viewer).user.capabilities),['dispatch.read']);
 assert.throws(()=>s.wpSharedLoadMonth('2026-12',editor),/功能權限/);
 assert.throws(()=>s.wpAttendanceLoad({month:'2026-12',employeeId:p.id},editor),/功能權限/);
 const meta=h.control.getSheetByName('Meta').rows.find(x=>x[0]==='company:dian:brief:v1:'+date);
 assert.equal(JSON.parse(meta[1]).last.actor,'employee:'+p.id);assert.ok(!meta[1].includes(editor));
 assert.equal(role(p,['dispatch-viewer'],1).revision,2);h.as('');
 assert.throws(()=>s.wpDispatchAccess({...save,expectedRevision:1,requestId:'ds-brief-update-01'},editor),/功能權限/);
 assert.equal(role(p,[],2,false).revision,3);h.as('');
 assert.throws(()=>s.wpDispatchAccess(read,editor),/角色授權/);
 h.as('admin@example.com');assert.equal(s.wpOwnerDispatchBrief({...q,date}).revision,1);
});

test('DT-b production design gateway isolates private workbook, verifies roles, and atomically commits inventory events',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope;
 s.WorkPulseOperations=WorkPulseOperations;
 vm.runInContext(read('artwork/ProductionOperations.gs'),s);
 h.as('admin@example.com');
 const viewer=s.wpOwnerSaveEmployee({name:'美工唯讀測試',active:true,expectedRevision:0,requestId:'design-viewer-roster'}).employees.find(x=>x.id!==p.id);
 Object.assign(h.props,{WORKPULSE_PAIRING_MODE:'personal-v1',WORKPULSE_ROLE_MODE:'core-v1',WORKPULSE_COMPANY_ID:'jie'});
 const q={action:'status',companyId:'jie'},workspace={action:'workspace',companyId:'jie'};
 assert.throws(()=>s.wpDesignAccess(q),/尚未啟用/);assert.throws(()=>s.wpDesignAccess(workspace),/尚未啟用/);
 const book=h.makeBook('synthetic private operations');book.sheets[0].setName('DesignEvents');const sheet=book.sheets[0];
 Object.assign(h.props,{WORKPULSE_DESIGN_ENABLED:'true',WORKPULSE_DESIGN_SHEET_ID:book.id,WORKPULSE_DESIGN_GENERATION:'synthetic-generation-01'});
 assert.equal(s.wpDesignSetupCheck_(),'empty');assert.equal(sheet.getLastRow(),0);
 h.as('');assert.throws(()=>s.wpDesignSetupCheck_(),/持有帳號/);h.as('admin@example.com');
 sheet.appendRow([s.wpDesignHeader_()]);assert.equal(s.wpDesignSetupCheck_(),'ready');assert.equal(sheet.getLastRow(),1);
 h.props.WORKPULSE_DESIGN_WRITES_ENABLED='true';assert.throws(()=>s.wpDesignSetupCheck_(),/停用美工寫入/);h.props.WORKPULSE_DESIGN_WRITES_ENABLED='false';
 const owner=s.wpDesignAccess(q);assert.equal(owner.writesEnabled,false);assert.ok(!JSON.stringify(owner).includes(book.id));
 const ownerWorkspace=s.wpDesignAccess(workspace);assert.equal(ownerWorkspace.scope,owner.scope);assert.equal(ownerWorkspace.writesEnabled,false);assert.equal(ownerWorkspace.revision,0);assert.equal(ownerWorkspace.pending,null);assert.equal(sheet.getLastRow(),1);assert.ok(!JSON.stringify(ownerWorkspace).includes(book.id));
 const role=(person,roles,revision,grants=[])=>{h.as('admin@example.com');return s.wpOwnerAccessAdmin({action:'role',role:{personId:person.id,roles,grants,expectedRevision:revision,active:true}});};
 const pair=person=>{h.as('admin@example.com');const code=s.wpOwnerAccessAdmin({action:'pair',personId:person.id}).code;h.as('');return s.wpAccessBind(person.id,s.wpAccessUnlock(code).token).token;};
 assert.throws(()=>role(p,[],0,['design.write']),/對應讀取/);
 role(p,['staff'],0);role(viewer,['design-viewer'],0);
 const editorToken=pair(p),viewerToken=pair(viewer);
 assert.throws(()=>s.wpDesignAccess(q,editorToken),/功能權限/);assert.throws(()=>s.wpDesignAccess(workspace,editorToken),/功能權限/);
 assert.throws(()=>s.wpDesignAccess(q),/持有帳號/);
 role(p,['staff','design-editor'],1);h.as('');
 const editor=s.wpDesignAccess(q,editorToken),v=s.wpDesignAccess(q,viewerToken);
 assert.notEqual(editor.scope,v.scope);assert.equal(v.writesEnabled,false);
 h.props.WORKPULSE_DESIGN_WRITES_ENABLED='true';
 assert.equal(s.wpDesignAccess(q,editorToken).writesEnabled,true);
 assert.equal(s.wpDesignAccess(q,viewerToken).writesEnabled,false);
 const viewWorkspace=s.wpDesignAccess(workspace,viewerToken);assert.equal(viewWorkspace.scope,v.scope);assert.equal(viewWorkspace.writesEnabled,false);assert.equal(viewWorkspace.pending,null);
 assert.throws(()=>s.wpDesignAccess({...workspace,scope:editor.scope},viewerToken),/請求無效/);assert.throws(()=>s.wpDesignAccess({...workspace,companyId:'dian'},viewerToken),/公司範圍/);
 assert.throws(()=>s.wpDesignAccess({...q,actor:'owner'},editorToken),/請求無效/);
 assert.throws(()=>s.wpDesignAccess({...q,companyId:'dian'},editorToken),/公司範圍/);
 const readQ={action:'read',companyId:'jie',scope:editor.scope};
 assert.throws(()=>s.wpDesignAccess(readQ,viewerToken),/範圍不符/);
 const commands=[
 {type:'store.add',id:'s',name:'合成店家'},
 {type:'template.add',id:'t',title:'圖貼',category:'門面'},
 {type:'product.add',id:'p',sku:'SYNTHETIC-SKU',familyId:'t',name:'圖貼',unit:'張',specification:'A4',version:'1'},
 {type:'batch.add',id:'b',productId:'p',date:'2026-12-16',planned:20,printed:20},
 {type:'stock.move',id:'in',kind:'receipt',batchId:'b',productId:'p',date:'2026-12-16',quantity:10},
 {type:'stock.move',id:'out',kind:'issue',storeId:'s',productId:'p',date:'2026-12-16',quantity:8}];
 const base={companyId:'jie',scope:editor.scope};
 const request=(command,revision,id='design-test-request-'+revision)=>({...base,action:'prepare',input:{companyId:'jie',expectedRevision:revision,requestId:id,command}});
 const prepare=q=>s.wpDesignAccess(q,editorToken).pending;
 const pending=()=>s.wpDesignAccess({...base,action:'pending'},editorToken).pending;
 const commit=p=>s.wpDesignAccess({...base,action:'execute',intentId:p.intentId},editorToken);
 const resolve=(p,decision)=>s.wpDesignAccess({...base,action:'resolve',intentId:p.intentId,requestId:p.input.requestId,decision},editorToken);
 assert.throws(()=>s.wpDesignAccess({...request(commands[0],0),scope:v.scope},viewerToken),/功能權限/);
 assert.throws(()=>s.wpDesignAccess({...base,action:'execute',intentId:'a'.repeat(32)},editorToken),/沒有待確認/);
 for(let i=0;i<commands.length;i++){
  const q=request(commands[i],i),p=prepare(q);assert.equal(p.receipt.state,'uncommitted');
  assert.equal(prepare(q).intentId,p.intentId);assert.equal(pending().intentId,p.intentId);
  const snapshot=s.wpDesignAccess(workspace,editorToken);assert.equal(snapshot.revision,i);assert.equal(snapshot.pending.intentId,p.intentId);assert.equal(snapshot.pending.receipt.revision,snapshot.revision);assert.equal(s.wpDesignAccess(workspace,viewerToken).pending,null);
  assert.throws(()=>prepare(request(commands[i],i,'different-request-'+i)),/已有待確認/);
  if(i===5){
   // Simulate append success followed by lost response. The persisted intent survives.
   const flush=s.SpreadsheetApp.flush;s.SpreadsheetApp.flush=()=>{throw Error('lost response');};
   assert.throws(()=>commit(p),/lost response/);s.SpreadsheetApp.flush=flush;
   assert.equal(pending().receipt.state,'committed');
   const recovered=s.wpDesignAccess(workspace,editorToken);assert.equal(recovered.pending.receipt.state,'committed');assert.equal(recovered.revision,6);
   assert.equal(commit(p).deduplicated,true);
   h.props.WORKPULSE_DESIGN_WRITES_ENABLED='false';
   assert.equal(pending().receipt.committedRevision,6);
   assert.throws(()=>commit(p),/寫入尚未啟用/);
   assert.throws(()=>resolve(p,'discard-uncommitted'),/結果已變更/);
   h.props.WORKPULSE_DESIGN_WRITES_ENABLED='true';
  }else assert.equal(commit(p).committedRevision,i+1);
  assert.equal(resolve(p,'ack-committed').resolved.committedRevision,i+1);
  assert.equal(pending(),null);
  assert.throws(()=>commit(p),/沒有待確認/);
 }
 const extra=prepare(request({...commands[5],id:'extra'},6));
 assert.equal(commit(extra).kind,'rejected');assert.equal(pending().receipt.state,'uncommitted');
 assert.throws(()=>resolve(extra,'ack-committed'),/結果已變更/);
 assert.equal(resolve(extra,'discard-uncommitted').resolved.state,'uncommitted');
 assert.throws(()=>prepare(request({...commands[5],id:'stale'},5,'design-conflict-001')),/CONFLICT/);
 const paused=prepare(request({type:'store.add',id:'paused',name:'不應寫入'},6,'design-paused-001'));
 h.as('admin@example.com');s.workPulsePauseFieldWrites();h.as('');
 assert.throws(()=>commit(paused),/維護中/);
 h.as('admin@example.com');s.workPulseResumeFieldWrites();h.as('');
 h.props.WORKPULSE_DESIGN_WRITES_ENABLED='false';
 assert.throws(()=>commit(paused),/寫入尚未啟用/);
 assert.equal(resolve(paused,'discard-uncommitted').resolved.state,'uncommitted');
 h.props.WORKPULSE_DESIGN_WRITES_ENABLED='true';
 // An old in-flight generation cannot commit a new intent, even with identical input.
 const discardRequest=request({type:'store.add',id:'discarded',name:'不應寫入'},6,'design-discard-001'),first=prepare(discardRequest);
 assert.throws(()=>s.wpDesignAccess({...base,action:'pending'},viewerToken),/範圍不符/);
 assert.equal(s.wpDesignAccess({companyId:'jie',scope:v.scope,action:'pending'},viewerToken).pending,null);
 resolve(first,'discard-uncommitted');const second=prepare(discardRequest);
 assert.notEqual(second.intentId,first.intentId);assert.throws(()=>commit(first),/世代不符/);
 assert.throws(()=>resolve(first,'discard-uncommitted'),/世代不符/);
 resolve(second,'discard-uncommitted');
 assert.equal(pending(),null);
 assert.equal(sheet.getLastRow(),7);assert.equal(JSON.parse(sheet.rows[6][0]).actor,'employee:'+p.id);
 assert.ok(!JSON.stringify(sheet.rows).includes(editorToken));
 assert.equal(s.wpDesignAccess({...readQ,scope:v.scope},viewerToken).revision,6);
 // Fail closed for a shared file, wrong generation, control DB or revoked role.
 const file=h.files.get(book.id),originalSharing=file.getSharingAccess;
 file.getSharingAccess=()=> 'public';assert.throws(()=>s.wpDesignAccess(readQ,editorToken),/非資料持有者/);file.getSharingAccess=originalSharing;
 h.props.WORKPULSE_DESIGN_GENERATION='synthetic-generation-02';assert.throws(()=>s.wpDesignAccess(q,editorToken),/範圍或格式/);
 h.props.WORKPULSE_DESIGN_GENERATION='synthetic-generation-01';
 h.props.WORKPULSE_DESIGN_SHEET_ID=h.props.WORKPULSE_SHEET_ID;assert.throws(()=>s.wpDesignAccess(q,editorToken),/尚未設定/);
 h.props.WORKPULSE_DESIGN_SHEET_ID=book.id;
 // Two actors stage at the same ledger revision; only the first commit succeeds.
 const employeeIntent=prepare(request({type:'store.add',id:'race-employee',name:'不得寫入'},6,'design-race-employee'));
 h.as('admin@example.com');
 const ownerBase={companyId:'jie',scope:owner.scope};
 const ownerIntent=s.wpDesignAccess({...ownerBase,action:'prepare',input:{companyId:'jie',expectedRevision:6,requestId:'design-race-owner',command:{type:'store.add',id:'race-owner',name:'持有者新增'}}}).pending;
 assert.equal(s.wpDesignAccess({...ownerBase,action:'execute',intentId:ownerIntent.intentId}).committedRevision,7);
 s.wpDesignAccess({...ownerBase,action:'resolve',intentId:ownerIntent.intentId,requestId:ownerIntent.input.requestId,decision:'ack-committed'});
 h.as('');assert.equal(commit(employeeIntent).code,'conflict');
 assert.equal(pending().receipt.state,'uncommitted');
 role(p,['staff','design-viewer'],2);h.as('');
 assert.equal(pending().intentId,employeeIntent.intentId);
 assert.throws(()=>commit(employeeIntent),/功能權限/);
 assert.equal(resolve(employeeIntent,'discard-uncommitted').resolved.state,'uncommitted');
 role(p,['staff'],3);h.as('');assert.throws(()=>s.wpDesignAccess(readQ,editorToken),/功能權限/);
 assert.equal(sheet.getLastRow(),8);
});

test('批次出勤需要持有者或逐人配對、匯出權與明確名單，撤權立即阻擋下載',()=>{
 const {h,p}=sharedCodeHarness(),s=h.scope,query={batch:true,actualOnly:true,startDate:'2026-11-01',endDate:'2026-11-30'};
 h.as('admin@example.com');
 s.wpOwnerSaveEmployee({id:p.id,name:p.name,active:true,canExportExcel:true,expectedRevision:p.revision,requestId:'batch-allow-004001'});
 s.wpOwnerSaveEmployee({name:'無出勤者',active:true,expectedRevision:0,requestId:'batch-person-004002'});
 const list=s.wpAttendanceRange(query);assert.equal(list.people.length,2);assert.ok(list.people.every(x=>x.rows.length===0));
 Object.assign(h.props,{WORKPULSE_PAIRING_MODE:'personal-v1',WORKPULSE_COMPANY_ID:'jie',WORKPULSE_PAIRING_TARGET:p.id});
 s.wpPreparePersonalPairing_();const code=h.props.WORKPULSE_PAIRING_DISPLAY_CODE;h.as('');
 const t=s.wpAccessBind(p.id,s.wpAccessUnlock(code).token).token;
 assert.throws(()=>s.wpAttendanceRange(query,t),/整批薪資/);
 h.props.WORKPULSE_PAYROLL_ACCOUNTANTS=JSON.stringify({company:'dian',employeeIds:[p.id]});
 assert.throws(()=>s.wpAttendanceRange(query,t),/整批薪資/);
 h.props.WORKPULSE_PAYROLL_ACCOUNTANTS=JSON.stringify({company:'jie',employeeIds:[p.id]});
 assert.equal(s.wpAttendanceRange(query,t).people.length,2);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true},t).canExportBatch,true);
 assert.throws(()=>s.wpAttendanceRange({...query,bonus:20},t),/格式/);
 assert.equal(s.wpAttendanceRange({...query,authorizeOnly:true},t).people,undefined);
 delete h.props.WORKPULSE_PAYROLL_ACCOUNTANTS;
 assert.throws(()=>s.wpAttendanceRange({...query,authorizeOnly:true},t),/整批薪資/);
});

test('正式美工初始化僅持有者可明確建立一次私人空庫，既有與中斷設定不重建',()=>{
 const {h}=sharedCodeHarness(),s=h.scope;s.WorkPulseOperations=WorkPulseOperations;
 vm.runInContext(read('artwork/ProductionOperations.gs'),s);
 s.Utilities.getUuid=randomUUID;
 const before=h.books.size;
 h.as('');assert.throws(()=>s.wpDesignInitialize_(),/持有帳號/);assert.throws(()=>s.wpDesignAccess({action:'setup',companyId:'jie'}),/持有帳號/);assert.throws(()=>s.wpDesignAccess({action:'initialize',companyId:'jie',confirm:'create-private-workbook'}),/持有帳號/);
 assert.equal(h.books.size,before);h.as('admin@example.com');
 assert.equal(s.wpDesignAccess({action:'setup',companyId:'jie'}).state,'new');
 h.props.WORKPULSE_DESIGN_SETUP_PENDING='true';
 assert.equal(s.wpDesignAccess({action:'setup',companyId:'jie'}).state,'blocked');
 assert.throws(()=>s.wpDesignInitialize_(),/禁止重建/);assert.equal(h.books.size,before);
 delete h.props.WORKPULSE_DESIGN_SETUP_PENDING;
 h.props.WORKPULSE_DESIGN_GENERATION='existing-configuration';
 assert.throws(()=>s.wpDesignInitialize_(),/禁止重建/);delete h.props.WORKPULSE_DESIGN_GENERATION;
 assert.equal(s.wpDesignAccess({action:'initialize',companyId:'jie',confirm:'create-private-workbook'}).state,'ready');assert.equal(h.books.size,before+1);
 assert.equal(JSON.parse(s.wpDesignAccess({action:'workspace',companyId:'jie',format:'json-v1'})).pending,null);
 assert.equal(h.props.WORKPULSE_DESIGN_WRITES_ENABLED,'false');assert.equal(h.props.WORKPULSE_DESIGN_ENABLED,'true');
 const book=h.books.get(h.props.WORKPULSE_DESIGN_SHEET_ID);assert.notEqual(book.id,h.control.id);
 assert.equal(book.getSheetByName('DesignEvents').getLastRow(),1);
 assert.equal(s.wpDesignAccess({action:'status',companyId:'jie'}).writesEnabled,false);
 assert.throws(()=>s.wpDesignAccess({action:'initialize',companyId:'jie',confirm:'create-private-workbook'}),/禁止重建/);assert.equal(h.books.size,before+1);
 // 唯有持有者另行啟用寫入後，才可匯入真實目錄；不新增其他實體。
 const cap=s.wpDesignAccess({action:'status',companyId:'jie'}),base={companyId:'jie',scope:cap.scope};
 h.props.WORKPULSE_DESIGN_WRITES_ENABLED='true';
 const input={companyId:'jie',expectedRevision:0,requestId:'design-import-test-0410',command:{type:'template.import',items:[{id:'a',title:'圖貼',category:'門面'},{id:'b',title:'招牌',category:'門面'}]}};
 const pending=s.wpDesignAccess({...base,action:'prepare',input}).pending;
 assert.equal(book.getSheetByName('DesignEvents').getLastRow(),1);
 const result=s.wpDesignAccess({...base,action:'execute',intentId:pending.intentId});
 assert.equal(result.state.templates.length,2);assert.equal(result.state.products.length,0);assert.equal(result.state.stores.length,0);
 assert.equal(book.getSheetByName('DesignEvents').getLastRow(),2);
});

// 啟動整合 RPC：實際 GAS harness 同資料對照舊四次 RPC，不使用假耗時推論。
test('管理員單次啟動保留雙重驗證、相同當月統計與更少 Sheets 讀取',()=>{
 const h=harness(),s=h.scope;h.setup();const active=h.employee();
 const inactive=s.wpOwnerSaveEmployee({name:'歷史人員',active:true,expectedRevision:0,requestId:'perf-roster-add-0001'}).employees.find(p=>p.id!==active.id);
 s.wpSharedSaveJournal(h.entry(active,'2026-11',0,'perf-journal-active-01'));
 s.wpSharedSaveJournal(h.entry(inactive,'2026-11',0,'perf-journal-retired-01'));
 s.wpOwnerSaveEmployee({id:inactive.id,name:inactive.name,active:false,expectedRevision:inactive.revision,requestId:'perf-roster-stop-0001'});
 s.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 let reads=0,opens=0;const rows=s.wpRows_,open=s.SpreadsheetApp.openById;
 s.wpRows_=function(sheet){reads++;return rows(sheet);};s.SpreadsheetApp.openById=function(id){opens++;return open(id);};
 const f={startDate:'2026-11-01',endDate:'2026-11-30',employeeId:'all',departmentId:'all',project:'all',category:'all',status:'all'};
 s.wpAccessStatus();const original=s.wpSharedBootstrap('2026-11');s.wpOwnerBootstrap();const report=s.wpSharedQueryReport(f);const oldReads=reads,oldOpens=opens;
 reads=0;opens=0;const result=s.wpPortalStartup('2026-11'),seed=result.bootstrap;
 assert.equal(result.access.owner,true);assert.equal(seed.user.role,'admin');
 assert.equal(JSON.stringify(seed.store),JSON.stringify(original.store));
 assert.equal(seed.store.employees.length,1);assert.equal(seed.initialReport.employees.length,2);
 assert.equal(seed.initialReport.employees.some(p=>p.id===inactive.id),true);
 assert.equal(Object.hasOwn(seed.initialReport.employees[0],'hireDate'),false);
 const local=initialMonthlyReport(JSON.parse(JSON.stringify(seed)),f);
 assert.deepEqual(local.journals,JSON.parse(JSON.stringify(report.journals)));
 assert.deepEqual(local.employees,JSON.parse(JSON.stringify(report.employees)));
 assert.deepEqual(local.projects,JSON.parse(JSON.stringify(report.projects)));
 assert.ok(reads<oldReads,`${reads} vs ${oldReads} Sheets reads`);assert.ok(opens<oldOpens,`${opens} vs ${oldOpens} opens`);
 console.log(`Startup fixture: Sheets row reads ${oldReads} -> ${reads}; workbook opens ${oldOpens} -> ${opens}`);
 h.as('staff@example.com');assert.throws(()=>s.wpPortalStartup('2026-11'),/固定人員/);h.as('admin@example.com');h.effective('staff@example.com');assert.throws(()=>s.wpPortalStartup('2026-11'),/持有者身分/);
});
test('未配對員工的整合啟動僅回存取狀態，不讀 Sheets，也不接受額外 token 升級身分',()=>{
 const {h,token}=sharedCodeHarness(),s=h.scope,t=token();
 const normal=s.wpSharedBootstrap('2026-11',t);assert.equal(normal.user.role,'guest');assert.equal(normal.initialReport,undefined);
 s.SpreadsheetApp.openById=()=>{throw Error('UNEXPECTED SHEETS READ');};
 for(const email of ['','staff@example.com','external@elsewhere.com']){
  h.as(email);const result=s.wpPortalStartup('2026-11',t);assert.deepEqual(Object.keys(result),['access']);assert.equal(result.access.owner,false);assert.equal(result.bootstrap,undefined);
 }
 h.effective('staff@example.com');assert.throws(()=>s.wpPortalStartup('2026-11'),/持有者身分/);
});
test('跨月報表只讀一次索引，仍檢查每個月份文件標籤',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 s.wpSharedSaveJournal(h.entry(p,'2026-11',0,'perf-month-nov-0001'));s.wpSharedSaveJournal(h.entry(p,'2026-12',0,'perf-month-dec-0001'));
 let count=0;const rows=s.wpRows_;s.wpRows_=function(sheet){if(sheet.getName()==='MonthIndex')count++;return rows(sheet);};
 const f={startDate:'2026-11-01',endDate:'2026-12-31'};assert.equal(s.wpSharedQueryReport(f).journals.length,2);assert.equal(count,1);
 const m=s.wpMonthFile_(h.control,'2026-12',false);m.getSheetByName('Meta').rows.find(r=>r[0]==='month')[1]='2026-10';
 assert.throws(()=>s.wpSharedQueryReport(f),/月份文件內容與索引不符/);
});

test('出勤首頁單次持有者啟動只讀出勤，首次讀日誌仍保留版本和完整紀錄',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 s.wpSharedSaveJournal(h.entry(p,'2026-11',0,'home-journal-000001'));
 s.wpAttendanceSave({date:'2026-11-25',employeeId:p.id,dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,notes:'出勤首頁',expectedRevision:0,requestId:'home-attendance-00001'});
 s.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const expected=s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true});
 const journal=s.wpSharedLoadMonth('2026-11');
 const read=s.wpRows_,reads=[];s.wpRows_=function(sheet){reads.push(sheet.getName());return read(sheet);};
 const original=s.wpPortalStartup('2026-11');const fullReads=reads.length;reads.length=0;
 const result=s.wpPortalStartup({month:'2026-11',view:'attendance',employeeId:p.id});
 assert.equal(result.bootstrap.journalDeferred,true);assert.equal(result.bootstrap.store.journals.length,0);
 assert.equal(result.bootstrap.initialReport,undefined);
 assert.equal(JSON.stringify(result.bootstrap.initialAttendance),JSON.stringify(expected));
 assert.equal(result.bootstrap.initialAttendance.canExportExcel,true);
 assert.equal(result.bootstrap.initialAttendance.canExportBatch,true);
 assert.ok(reads.includes('Attendance'));for(const name of ['Audit','Journals','Tasks'])assert.ok(!reads.includes(name),name);
 assert.ok(reads.length<fullReads,`attendance ${reads.length}, report ${fullReads}`);
 console.log(`Attendance home fixture: ${fullReads} -> ${reads.length} Sheets reads; no journal/task/audit reads`);
 assert.equal(JSON.stringify(s.wpSharedLoadMonth('2026-11')),JSON.stringify(journal));
 assert.equal(original.bootstrap.store.journals[0].revision,journal.journals[0].revision);
 assert.equal(s.wpPortalStartup({month:'2026-11',view:'attendance',employeeId:'missing'}).bootstrap.initialAttendance.employeeId,p.id);
});
test('出勤首頁固定員工不能指定他人或以首頁入口繞過存取，延期日誌仍需 token',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token();
 const req={month:'2026-11',view:'attendance',employeeId:'other-person'};
 assert.deepEqual(Object.keys(s.wpPortalStartup(req,t)),['access']);
 assert.throws(()=>s.wpSharedBootstrap(req,'forged'),/工作階段/);
 const result=s.wpSharedBootstrap(req,t);
 assert.equal(result.user.role,'guest');assert.equal(result.journalDeferred,true);
 assert.equal(result.initialAttendance.employeeId,p.id);
 assert.equal(result.initialAttendance.canExportExcel,false);assert.equal(result.initialAttendance.canExportBatch,false);
 assert.equal(result.store.journals.length,0);
 assert.throws(()=>s.wpSharedLoadMonth('2026-11','forged'),/工作階段/);
});

test('撤銷例假出勤保留版本、前後稽核、重送，並排除單人及整批薪資範圍',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 s.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const base={employeeId:p.id,date:'2026-11-22',dayType:'weekly',startTime:'09:00',endTime:'12:00',breakMinutes:0,leaveType:'none',leaveMinutes:0,notes:'誤登',expectedRevision:0,requestId:'revoke-create-00001'};
 const first=s.wpAttendanceSave(base).row;
 const request={action:'revoke',employeeId:p.id,date:base.date,expectedRevision:1,requestId:'revoke-action-00001'};
 assert.throws(()=>s.wpAttendanceSave({...request,expectedRevision:0}),/CONFLICT/);
 const result=s.wpAttendanceSave(request);assert.equal(result.row.id,first.id);assert.equal(result.row.revoked,true);assert.equal(result.row.revision,2);
 assert.equal(s.wpAttendanceSave(request).deduplicated,true);
 assert.throws(()=>s.wpAttendanceSave({...base,expectedRevision:1,requestId:'revoke-stale-00001'}),/CONFLICT/);
 const loaded=s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true});
 assert.equal(loaded.rows.length,0);assert.equal(loaded.revokedRevisions[base.date],2);
 const range={startDate:'2026-11-01',endDate:'2026-11-30',actualOnly:true};
 assert.equal(s.wpAttendanceRange({...range,employeeId:p.id}).rows.length,0);
 assert.equal(s.wpAttendanceRange({...range,batch:true}).people.find(x=>x.employeeId===p.id).rows.length,0);
 const book=s.wpMonthFile_(h.control,'2026-11',false),audit=s.wpRows_(book.getSheetByName('Audit'));
 const detail=audit.find(x=>String(x.action).startsWith('attendance.revoke.prepared '));
 const snapshot=JSON.parse(detail.action.slice('attendance.revoke.prepared '.length));
 assert.equal(snapshot.before.startTime,'09:00');assert.equal(snapshot.before.notes,'誤登');assert.equal(snapshot.after.revoked,true);
 assert.equal(audit.filter(x=>x.action==='attendance.revoked').length,1);
 assert.equal(s.wpOwnerMonthIntegrity({month:'2026-11'}).status,'passed');
 const again=s.wpAttendanceSave({...base,expectedRevision:2,requestId:'revoke-recreate-0001'}).row;
 assert.equal(again.id,first.id);assert.equal(again.revision,3);assert.equal(again.workedMinutes,180);
 assert.throws(()=>s.wpAttendanceSave(request),/CONFLICT/);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id}).rows.length,1);
});

test('清除工時可保留特休與日別，未經撤銷不得寫入空白出勤',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 const base={employeeId:p.id,date:'2026-11-23',dayType:'workday',startTime:'13:00',endTime:'17:00',breakMinutes:0,leaveType:'annual',leaveMinutes:240,notes:'半日',expectedRevision:0,requestId:'clear-create-000001'};
 s.wpAttendanceSave(base);
 const clear={...base,startTime:'',endTime:'',expectedRevision:1,requestId:'clear-time-00000001'};
 const row=s.wpAttendanceSave(clear).row;assert.equal(row.workedMinutes,0);assert.equal(row.leaveMinutes,240);assert.equal(row.leaveType,'annual');assert.equal(row.dayType,'workday');assert.equal(row.notes,'半日');
 assert.throws(()=>s.wpAttendanceSave({...clear,leaveType:'none',leaveMinutes:0,expectedRevision:2,requestId:'clear-empty-0000001'}),/請填寫/);
 const audit=s.wpRows_(s.wpMonthFile_(h.control,'2026-11',false).getSheetByName('Audit'));
 assert.ok(audit.some(x=>String(x.action).startsWith('attendance.clear.prepared ')));
});

test('出勤首頁延後 Projects 並於首次日誌讀取同時回傳；舊月份契約不變',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 h.control.getSheetByName('Projects').appendRow(['project-id','測試專案',true]);
 s.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';const reads=[],original=s.wpRows_;
 s.wpRows_=function(sheet){reads.push(sheet.getName());return original(sheet);};
 const home=s.wpPortalStartup({month:'2026-11',view:'attendance',employeeId:p.id}).bootstrap;
 assert.equal(home.projectsDeferred,true);assert.equal(home.store.projects.length,0);assert.ok(!reads.includes('Projects'));
 assert.equal(typeof home.timingMs.attendance.monthOpen,'number');
 const loaded=s.wpSharedLoadMonth({month:'2026-11',includeProjects:true});
 assert.ok(loaded.projects.includes('測試專案'));assert.equal(JSON.stringify(loaded.projects),JSON.stringify(s.wsActiveProjects_(h.control)));
 assert.equal(s.wpSharedLoadMonth('2026-11').projects,undefined);
});

test('撤銷受固定人員、停寫、原始收據重送保護；中斷不重新建立紀錄',()=>{
 const {h,p,token}=sharedCodeHarness(),s=h.scope,t=token();
 const base={employeeId:p.id,date:'2026-11-22',dayType:'weekly',startTime:'09:00',endTime:'10:00',breakMinutes:0,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'revoke-guard-000001'};
 s.wpAttendanceSave(base,t);
 const req={action:'revoke',employeeId:p.id,date:base.date,expectedRevision:1,requestId:'revoke-guard-000002'};
 assert.throws(()=>s.wpAttendanceSave(req,'forged'),/工作階段/);
 assert.throws(()=>s.wpAttendanceSave({...req,employeeId:'other-person'},t),/固定人員/);
 h.control.getSheetByName('Meta').appendRow(['fieldWritesPausedAt',new Date().toISOString()]);
 assert.throws(()=>s.wpAttendanceSave(req,t),/維護中/);
 h.control.getSheetByName('Meta').rows.pop();
 const book=s.wpMonthFile_(h.control,'2026-11',false),requests=book.getSheetByName('Requests'),old=requests.appendRow;
 requests.appendRow=function(){throw Error('fixture receipt interrupted');};
 assert.throws(()=>s.wpAttendanceSave(req,t),/fixture receipt interrupted/);
 requests.appendRow=old;
 assert.equal(s.wpAttendanceSave(req,t).row.revoked,true);
 assert.equal(s.wpAttendanceSave(req,t).deduplicated,true);
 assert.equal(s.wpAttendanceLoad({month:'2026-11',employeeId:p.id,actualOnly:true},t).rows.length,0);
 assert.equal(s.wpRows_(book.getSheetByName('Audit')).filter(x=>x.action==='attendance.revoked').length,1);
});

test('實際工作起點由出勤送入，GAS 存檔與批次薪資匯出一致，不自動扣提前工作',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 s.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const a={employeeId:p.id,dayType:'workday',endTime:'17:30',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0};
 const rows=[['2026-11-24','08:30','早到 08:15（未工作）',0],['2026-11-25','08:15','實際工作',15],['2026-11-26','07:30','出差',60]];
 rows.forEach(([date,startTime,notes,minutes],i)=>{
  const row=s.wpAttendanceSave({...a,date,startTime,notes,requestId:'early-work-00000'+i}).row;
  assert.equal(row.overtimeMinutes,minutes);assert.equal(row.notes,notes);
 });
 const report=s.wpAttendanceRange({startDate:'2026-11-01',endDate:'2026-11-30',actualOnly:true,batch:true});
 assert.deepEqual(Array.from(report.people.find(x=>x.employeeId===p.id).rows,r=>r.overtimeMinutes),[0,15,60]);
});

test('v0.41.9 GAS 舊時間字串可讀，無效值仍拒絕',()=>{
 const h=harness();
 assert.equal(h.scope.wpAttClock_('8:30'),510);
 assert.equal(h.scope.wpAttMinutes_({startTime:'8:30',endTime:'17:30',breakMinutes:60}),480);
 const r=h.scope.wpAttRecord_({startTime:'8:30',endTime:'17:30',dayType:'workday',workedMinutes:480});
 assert.equal(r.startTime,'08:30');assert.equal(r.endTime,'17:30');
 assert.throws(()=>h.scope.wpAttClock_('25:00'),/時間/);
});

test('confirmed 14-hour attendance persists actual minutes, audit and payroll export; non-confirmed or forged confirmation do not write',()=>{
 const h=harness(),s=h.scope;h.setup();const p=h.employee();
 s.WP_PORTAL_KIND='unified';h.props.WORKPULSE_ACCESS_MODE='domain';
 const input={employeeId:p.id,date:'2026-11-25',dayType:'workday',startTime:'07:00',endTime:'22:00',breakMinutes:60,leaveType:'none',leaveMinutes:0,expectedRevision:0,requestId:'long-work-confirm-0001'};
 assert.throws(()=>s.wpAttendanceSave(input),/12 小時/);
 assert.throws(()=>s.wpAttendanceSave({...input,longWorkConfirmed:'true'}),/12 小時/);
 const saved=s.wpAttendanceSave({...input,longWorkConfirmed:true}).row;
 assert.equal(saved.workedMinutes,840);assert.equal(saved.overtimeMinutes,360);
 assert.equal(s.wpAttendanceSave({...input,longWorkConfirmed:true}).deduplicated,true);
 const report=s.wpAttendanceRange({startDate:'2026-11-01',endDate:'2026-11-30',actualOnly:true,batch:true});
 assert.equal(report.people.find(x=>x.employeeId===p.id).rows[0].workedMinutes,840);
 assert.ok([...h.books.values()].some(b=>b.getSheetByName('Audit')?.rows.some(r=>r[3]==='attendance.long-work-confirmed')));
});

test('category master group metadata is owner-only; staff active choices exclude disabled groups, history is unchanged',()=>{
 const h=harness(),s=h.scope;h.setup();
 const catalog={groups:[{name:'工程',active:true},{name:'舊類型',active:false}],entries:[{name:'現場勘查',description:'跨縣市現勘',group:'工程',active:true},{name:'舊工作',description:'舊說明',group:'舊類型',active:true},{name:'行政',description:'',group:'',active:true}]};
 const req={categories:['現場勘查','行政'],catalog,expectedRevision:0,requestId:'catalog-save-000001'};
 h.as('');assert.throws(()=>s.wpOwnerSaveCategories(req),/管理員/);
 h.as('admin@example.com');assert.throws(()=>s.wpOwnerSaveCategories({...req,categories:['行政']}),/不一致/);
 assert.equal(s.wpOwnerSaveCategories(req).ok,true);
 assert.equal(s.wpOwnerBootstrap().categoryCatalog.entries.length,3);
 h.as('');const store=s.wpSharedBootstrap('2026-11').store;
 assert.deepEqual(Array.from(store.categories),req.categories);
 assert.equal(store.categoryCatalog.entries.length,2);assert.equal(store.categoryCatalog.entries[0].description,'跨縣市現勘');
});
