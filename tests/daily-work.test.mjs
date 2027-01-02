import test from 'node:test';
import assert from 'node:assert/strict';
import {journalDayCounts,dailyJournalMarker,duplicateJournalTasks,renderDailyLedger,renderSavedDailyJournal} from '../src/features/journals/daily-work.js';
import {categoryCatalog,editCategoryCatalog,activeCatalogNames} from '../src/features/journals/categories.js';
import {validateAttendanceSubmission,payEstimate} from '../src/features/attendance/attendance.js';
import {buildAttendanceExportReport} from '../src/features/payroll/payroll.js';
import {calculatePayrollSnapshot} from '../src/features/payroll/payroll-html.js';
const task={category:'現場服務',project:'A',description:'現場勘查',result:'完成',status:'done',hours:2};
test('same-day journal state is scoped, unknown is distinct from empty; append duplicate detection does not block intentional edits',()=>{
 const record={date:'2026-12-03',employeeId:'a',tasks:[task]};
 const rows=[record,{...record,employeeId:'b'},{...record,date:'2026-11-03'}];
 assert.equal(journalDayCounts(rows,'a','2026-12',false),null);
 assert.equal(dailyJournalMarker(null,'2026-12-03').kind,'unknown');
 const counts=journalDayCounts(rows,'a','2026-12',true);
 assert.equal(counts.size,1);assert.equal(counts.get(record.date),1);
 assert.equal(dailyJournalMarker(counts,'2026-12-04').kind,'empty');
 assert.equal(duplicateJournalTasks({tasks:[task]},record),true);
 assert.equal(duplicateJournalTasks({editing:true,tasks:[task]},record),false);
 assert.equal(duplicateJournalTasks({tasks:[{...task,description:'其他工作'}]},record),false);
 assert.match(renderDailyLedger({month:'2026-12',rows:[],date:record.date,counts}),/日誌 1 項/);
 assert.match(renderSavedDailyJournal(record,{done:'完成'},true),/編輯全部/);
});
test('master category descriptions, group order and disable do not rename historical task keys',()=>{
 let c=categoryCatalog(['現場服務','行政']);
 c=editCategoryCatalog(c,{kind:'categoryGroups',name:'工程',order:1,active:true});
 c=editCategoryCatalog(c,{kind:'categories',id:'現場服務',name:'現場服務',description:'跨縣市現勘',group:'工程',active:true,order:1});
 assert.deepEqual(activeCatalogNames(c),['現場服務','行政']);
 assert.equal(c.entries[0].description,'跨縣市現勘');
 c=editCategoryCatalog(c,{kind:'categoryGroups',id:'工程',name:'工程管理',order:1,active:false});
 assert.deepEqual(activeCatalogNames(c),['行政']);
 assert.equal(c.entries[0].group,'工程管理');
 assert.throws(()=>editCategoryCatalog(c,{kind:'categories',id:'行政',name:'行政',active:false,order:2}),/清單/);
});
test('14h actual time requires explicit confirmation; payroll keeps recorded total but never auto-estimates beyond supported bands',()=>{
 const d={dayType:'workday',startTime:'07:00',endTime:'22:00',breakMinutes:60,leaveType:'none',leaveMinutes:0};
 assert.throws(()=>validateAttendanceSubmission(d),/12 小時/);
 assert.equal(validateAttendanceSubmission(d,{preview:true}).workedMinutes,840);
 const checked=validateAttendanceSubmission({...d,longWorkConfirmed:true});
 assert.equal(checked.workedMinutes,840);assert.equal(checked.overtimeMinutes,360);
 assert.equal(payEstimate('workday',840,36000),null);
 const report=buildAttendanceExportReport({employeeId:'a',employeeName:'員工',startDate:'2026-12-01',endDate:'2026-12-31',today:new Date('2027-01-01T12:00:00Z'),rows:[{...checked,date:'2026-12-01',employeeId:'a',revision:1,notes:''}]});
 const result=calculatePayrollSnapshot(report,{mode:'monthly',wage:36000},null);
 assert.equal(result.totals.recordedDays,1);assert.equal(result.totals.recordedWork,840);
 assert.equal(result.totals.recordedOT,360);assert.equal(result.rows[0].reference,null);
 assert.match(result.rows[0].formula,/超過 12 小時/);assert.ok(result.errors.some(e=>e.includes('超過 12 小時')));
 assert.ok(!calculatePayrollSnapshot(report,{mode:'monthly',wage:36000,longWorkReviewed:true},null).errors.some(e=>e.includes('超過 12 小時')));
});

test('saved actions use task indices, never expose delete for the last task or read-only employee',()=>{
 const r={id:'abc',tasks:[task,{...task,description:'<script>'+ 'Z'.repeat(300)}]};
 const html=renderSavedDailyJournal(r,{done:'完成'},true);
 assert.match(html,/data-action="daily-edit-journal" data-index="1"/);
 assert.match(html,/data-action="daily-delete-task" data-index="1"/);
 assert.doesNotMatch(html,/<script>/);assert.match(html,/&lt;script&gt;/);
 assert.doesNotMatch(renderSavedDailyJournal(r,{done:'完成'},false),/data-action="daily-(edit|delete)/);
 assert.doesNotMatch(renderSavedDailyJournal({...r,tasks:[task]}, {},true),/daily-delete-task/);
 assert.match(renderSavedDailyJournal(r,{},true,true),/data-action="admin-delete-journal"/);
});
