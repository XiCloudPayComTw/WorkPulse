import test from 'node:test';
import assert from 'node:assert/strict';
import {previousCompletedMonth,payrollPeriod,payrollDays,buildPayrollReport,buildAttendanceExportReport} from '../src/features/payroll/payroll.js';
import {payrollWorkbookSheets,createPayrollXlsx} from '../src/features/payroll/payroll-xlsx.js';
import {buildStyledXlsx} from '../src/shared/xlsx.js';

function sampleRows(){
 return [
  {date:'2026-11-02',employeeId:'E1',dayType:'workday',startTime:'09:00',
   endTime:'20:00',workedMinutes:600,overtimeMinutes:120,breakMinutes:60,
   leaveType:'none',leaveMinutes:0,notes:'例行開發',revision:1,overtimePay:9999999},
  {date:'2026-11-07',employeeId:'E1',dayType:'rest',startTime:'09:00',
   endTime:'15:00',workedMinutes:360,overtimeMinutes:360,breakMinutes:0,
   leaveType:'none',leaveMinutes:0,notes:'週六支援',revision:2},
  {date:'2026-12-01',employeeId:'E1',dayType:'weekly',startTime:'09:00',
   endTime:'11:00',workedMinutes:120,overtimeMinutes:120,breakMinutes:0,
   leaveType:'none',leaveMinutes:0,notes:'例假出勤',revision:1}
 ];
}
function makeReport(start='2026-11-01',end='2026-11-30'){
 return buildPayrollReport({employeeId:'E1',employeeName:'小明',startDate:start,endDate:end,
 monthlyWage:36000,rows:sampleRows(),today:new Date(2027,0,9,12)});
}
test('default period is the whole previous month, including year transitions',()=>{
 assert.deepEqual(previousCompletedMonth(new Date(2026,11,2,12)),
   {startDate:'2026-11-01',endDate:'2026-11-30'});
 assert.deepEqual(previousCompletedMonth(new Date(2027,0,2,12)),
   {startDate:'2026-12-01',endDate:'2026-12-31'});
});
test('leap years follow native Gregorian calendar without external fetch',()=>{
 assert.deepEqual(previousCompletedMonth(new Date(2024,2,10,12)),
   {startDate:'2024-02-01',endDate:'2024-02-29'});
 assert.deepEqual(previousCompletedMonth(new Date(2025,2,10,12)),
   {startDate:'2025-02-01',endDate:'2025-02-28'});
 assert.deepEqual(previousCompletedMonth(new Date(2024,4,10,12)),
   {startDate:'2024-04-01',endDate:'2024-04-30'});
});
test('custom date ranges are validated and inclusive',()=>{
 assert.equal(payrollPeriod('2026-11-30','2026-12-01',new Date(2026,11,2)).days,2);
 assert.deepEqual(payrollDays('2026-11-30','2026-12-01'),['2026-11-30','2026-12-01']);
 assert.throws(()=>payrollPeriod('2025-02-29','2025-03-01'),/日期不存在/);
 assert.throws(()=>payrollPeriod('2026-12-01','2026-11-30'),/結束日期/);
 assert.throws(()=>payrollPeriod('2025-01-01','2026-02-01'),/366/);
 assert.throws(()=>payrollPeriod('2026-12-01','2026-12-30',new Date(2026,11,2)),/未來/);
});
test('payroll report contains all calendar dates, flags missing entries rather than zero attendance',()=>{
 const report=makeReport();
 assert.equal(report.days,30);
 assert.equal(report.recordedDays,2);
 assert.equal(report.missingDays,28);
 assert.equal(report.estimatedWorkingDays,21);
 assert.equal(report.leaveDays,0);
 assert.equal(report.rows[0].status,'未登記');
 assert.equal(report.rows[1].status,'已登記');
 assert.equal(report.workHours,16);
 assert.equal(report.overtimeHours,8);
 assert.equal(report.knownPaySubtotal,1800);
 assert.equal(report.rows[1].pay,400); // 2 hours * 4/3 * 150
 assert.equal(report.rows[6].pay,1400); // rest: 2 hours *4/3 + 4 hours *5/3
 assert.equal(report.rows[1].overtimePay,undefined);
});
test('monthly salary is applied only in returned local report object, not source rows',()=>{
 const source=sampleRows(),copy=JSON.stringify(source);
 const r=buildPayrollReport({employeeId:'E1',employeeName:'小明',startDate:'2026-11-01',
  endDate:'2026-11-30',monthlyWage:45000,rows:source,today:new Date(2027,0,9)});
 assert.equal(r.knownPaySubtotal,2250);
 assert.equal(JSON.stringify(source),copy);
 assert.throws(()=>buildPayrollReport({employeeId:'E1',startDate:'2026-11-01',
  endDate:'2026-11-30',monthlyWage:null,rows:source,today:new Date(2027,0,9)}),/月薪/);
});
test('cross-month queries combine records and warn about weekly rest-day manual calculation',()=>{
 const report=makeReport('2026-11-30','2026-12-02');
 assert.equal(report.days,3);
 assert.equal(report.recordedDays,1);
 assert.equal(report.manualReviewDays,1);
 assert.equal(report.totalPay,null);
 assert.equal(report.rows[1].status,'需人工核對');
});
test('xlsx export has four colored, merged, formula-backed worksheets',async()=>{
 const report=makeReport();
 const sheets=payrollWorkbookSheets(report);
 assert.deepEqual(sheets.map(s=>s.name),['試算總覽','出勤明細','計算依據','員工通知單']);
 assert.equal(sheets[0].rows[5][1].v,36000);
 assert.equal(sheets[1].rows.length>=40,true);
 const blob=createPayrollXlsx(report);
 assert.ok(blob.size>15000);
 const bytes=new Uint8Array(await blob.arrayBuffer()),parts=new Map();
 const decoder=new TextDecoder();
 for(let p=0;p<bytes.length-30;){
  const dv=new DataView(bytes.buffer,bytes.byteOffset+p);
  if(dv.getUint32(0,true)!==0x04034b50)break;
  const nameLen=dv.getUint16(26,true),extra=dv.getUint16(28,true),
    size=dv.getUint32(18,true);
  const name=decoder.decode(bytes.slice(p+30,p+30+nameLen));
  const start=p+30+nameLen+extra;
  parts.set(name,decoder.decode(bytes.slice(start,start+size)));
  p=start+size;
 }
 assert.equal(parts.size,9);
 assert.match(parts.get('xl/workbook.xml'),/員工通知單/);
 assert.match(parts.get('xl/worksheets/sheet4.xml'),/COUNT\(B13:B16\)=4/);
 assert.match(parts.get('xl/worksheets/sheet4.xml'),/fitToHeight="1"/);
 assert.match(parts.get('xl/worksheets/sheet1.xml'),/fitToHeight="1"/);
 assert.match(parts.get('xl/worksheets/sheet2.xml'),/fitToHeight="0"/);
 assert.match(parts.get('xl/styles.xml'),/wrapText="1"/);
 assert.match(parts.get('xl/styles.xml'),/FFEAF2F7|FF203F57/);
 assert.match(parts.get('xl/worksheets/sheet1.xml'),/mergeCells/);
 assert.match(parts.get('xl/worksheets/sheet1.xml'),/B6/);
 assert.match(parts.get('xl/worksheets/sheet1.xml'),/dataValidation type="list"[^>]*sqref="B5"/);
 assert.match(parts.get('xl/worksheets/sheet2.xml'),/MIN\(MAX\(H/);
 assert.match(parts.get('xl/worksheets/sheet2.xml'),/未登記/);
 assert.match(parts.get('xl/workbook.xml'),/fullCalcOnLoad="1"/);
 assert.doesNotMatch(parts.get('xl/worksheets/sheet2.xml'),/9999999/);
});
test('formula-injection-like remarks export as literal strings, never Excel formulas',async()=>{
 const rows=[{...sampleRows()[0],notes:'=HYPERLINK("https://evil.invalid","click")'}];
 const report=buildPayrollReport({employeeId:'E1',employeeName:'小明',
 startDate:'2026-11-02',endDate:'2026-11-02',monthlyWage:30000,
 rows,today:new Date(2027,0,1)});
 const sheets=payrollWorkbookSheets(report),day=sheets[1].rows[8];
 assert.equal(day[11].v,'=HYPERLINK("https://evil.invalid","click")');
 assert.equal(day[11].f,undefined);
 const xlsx=await createPayrollXlsx(report).arrayBuffer();
 assert.ok(xlsx.byteLength>10000);
});

test('Excel-only export leaves wages and cached amounts blank and ignores historical schedules',async()=>{
 const report=buildAttendanceExportReport({employeeId:'E1',employeeName:'小明',startDate:'2026-11-01',endDate:'2026-11-30',payDate:'2026-12-10',rows:sampleRows(),today:new Date(2027,0,9),scheduleByMonth:{'2026-11':{days:{'2026-11-03':'holiday'}}}});
 assert.equal(report.monthlyWage,null);assert.equal(report.knownPaySubtotal,null);assert.equal(report.missingWorkDays,0);assert.equal(report.estimatedWorkingDays,null);assert.equal(report.workedDays,2);assert.equal(report.missingDays,28);
 assert.equal(report.rows[1].pay,null);
 const sheets=payrollWorkbookSheets(report);assert.equal(sheets[0].rows[5][1].v,'');assert.equal(sheets[0].rows[5][4].cached,null);
 assert.equal(sheets[1].rows[9][8].cached,null);assert.ok(sheets.every(s=>s.protect));
 const xml=new TextDecoder().decode(await createPayrollXlsx(report).arrayBuffer());
 assert.match(xml,/sheetProtection sheet="1"/);assert.match(xml,/protection locked="0"/);assert.match(xml,/r="B6" t="inlineStr" s="16"/);assert.doesNotMatch(xml,/9999999/);
 assert.match(xml,/ISNUMBER/);assert.match(xml,/實際出勤天數/);assert.doesNotMatch(xml,/預估應上班天數|預計工作日缺漏|日別與班表不符/);
});
test('export excludes abnormal dates from automated Excel formulas',()=>{
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-12-01',endDate:'2026-12-01',rows:sampleRows(),today:new Date(2027,0,9)});
 assert.equal(report.manualReviewDays,1);assert.equal(payrollWorkbookSheets(report)[1].rows[8][8].f,undefined);
});

test('record-only export honors actual day type and recorded short shifts without weekday assumptions',()=>{
 const rows=[{...sampleRows()[0],date:'2026-11-01',dayType:'workday',workedMinutes:120,overtimeMinutes:0,startTime:'09:00',endTime:'11:00',breakMinutes:0},{...sampleRows()[0],date:'2026-11-02',dayType:'rest',workedMinutes:0,overtimeMinutes:0,startTime:'',endTime:'',breakMinutes:0}];
 const r=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-01',endDate:'2026-11-03',rows,today:new Date(2027,0,9),scheduleByMonth:{'2026-11':{days:{'2026-11-01':'weekly'}}}});
 assert.equal(r.workedDays,1);assert.equal(r.recordedDays,2);assert.equal(r.manualReviewDays,0);assert.equal(r.workHours,2);assert.equal(r.rows[2].status,'未登記');
});

test('employee notice retains blank editable money and requires all four confirmed amounts',async()=>{
 const report=buildAttendanceExportReport({employeeId:'E1',employeeName:'測試',startDate:'2026-11-01',endDate:'2026-11-03',rows:sampleRows(),today:new Date(2027,0,9)});
 const sheets=payrollWorkbookSheets(report),notice=sheets[3];
 assert.equal(notice.name,'員工通知單');
 assert.equal(notice.protect,true);
 assert.equal(notice.rows[4][5].cached,null);
 for(const n of [13,14,15])assert.deepEqual(notice.rows[n-1][1],{v:'',s:16});
 assert.match(notice.rows[15][1].f,/計算依據.*B37/);
 assert.equal(notice.rows[15][1].cached,null);
 assert.equal(notice.rows[17][1].cached,null);
 assert.match(notice.rows[17][1].f,/COUNT\(B13:B16\)=4/);
 assert.match(notice.rows[17][1].f,/SUM\(B13:B15\)-B16/);
 assert.equal(notice.rows[20][0].s,20);
 assert.match(notice.rows[9][0].v,/未登記 2 天/);
 const xml=new TextDecoder().decode(await createPayrollXlsx(report).arrayBuffer());
 assert.match(xml,/r="B13" t="inlineStr" s="16"/);
 assert.match(xml,/r="A21" t="inlineStr" s="20"/);
 assert.match(xml,/sheet4.xml/);
 assert.doesNotMatch(xml,/9999999/);
});
test('long attendance remarks retain complete literal text and receive taller rows',()=>{
 const note='測試長備註'.repeat(180);
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-02',endDate:'2026-11-02',rows:[{...sampleRows()[0],notes:note}],today:new Date(2027,0,9)});
 const detail=payrollWorkbookSheets(report)[1];
 assert.equal(detail.rows[8][11].v,note);
 assert.ok(detail.heights[9]>80&&detail.heights[9]<=409);
});

test('Excel-only wage modes select rate, separate ordinary-hour subtotal and exclude hourly holidays',()=>{
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-01',endDate:'2026-11-03',rows:sampleRows(),today:new Date(2027,0,9)});
 const [summary,detail,,notice]=payrollWorkbookSheets(report);
 assert.deepEqual(summary.validations,[{ref:'B5',values:['月薪制','時薪制']}]);
 assert.equal(summary.rows[4][1].s,20);assert.equal(summary.rows[5][1].v,'');
 assert.match(summary.rows[5][4].f,/B5="月薪制",ISNUMBER\(B6\),SIGN\(B6\)=1,E5=""/);
 assert.match(summary.rows[11][3].f,/SUMIFS/);assert.equal(summary.rows[11][3].cached,null);
 assert.match(detail.rows[9][8].f,/國定假日／特休出勤/);assert.match(detail.rows[9][8].f,/\$B\$5="月薪制"/);
 assert.match(notice.rows[5][1].f,/B5/);
});
test('new leave categories export without losing original labels or minutes',()=>{
 const rows=[{...sampleRows()[0],leaveType:'familyCare',leaveMinutes:120}];
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-02',endDate:'2026-11-02',rows,today:new Date(2027,0,9)});
 const detail=payrollWorkbookSheets(report)[1];assert.equal(detail.rows[8][9].v,'家庭照顧假');assert.equal(detail.rows[8][10].v,2);
});

test('versioned insurance estimates are separate from seven blank confirmed deductions',()=>{
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-01',endDate:'2026-11-30',rows:sampleRows(),today:new Date(2027,0,9)});
 const [, ,basis,notice]=payrollWorkbookSheets(report);
 assert.equal(basis.rows[23][1].v,'人工核對');
 for(let n=30;n<=36;n++)assert.deepEqual(basis.rows[n-1][1],{v:'',s:16});
 assert.match(basis.rows[29][2].f,/ROUND\(B25\*0\.115\*0\.2,0\)/);
 assert.match(basis.rows[30][2].f,/ROUND\(B25\*0\.01\*0\.2,0\)/);
 assert.match(basis.rows[31][2].f,/ROUND\(B26\*0\.0517\*0\.3,0\)\*\(1\+B27\)/);
 assert.match(basis.rows[31][2].f,/ISNUMBER\(B27\).*NOT\(SIGN\(B27\)=-1\).*NOT\(SIGN\(3-B27\)=-1\).*B27=INT\(B27\)/);
 assert.match(basis.rows[36][1].f,/COUNT\(B30:B36\)=7,NOT\(SIGN\(MIN\(B30:B36\)\)=-1\)/);
 assert.match(notice.rows[12][5].f,/計算依據.*B30/);
 assert.match(notice.rows[17][1].f,/NOT\(SIGN\(SUM\(B13:B15\)-B16\)=-1\)/);
 assert.equal(basis.rows[29][2].cached,null);
 assert.equal(basis.rows[36][1].cached,null);
 assert.ok(basis.protect);
});

test('payroll workbooks serialize under the existing strict formula writer for every insurance period',async()=>{
 const periods=[['2026-12-01','2026-12-31'],['2027-01-01','2027-01-31'],['2026-12-01','2027-01-31'],['2026-11-02','2026-11-08'],['2025-01-01','2025-01-31']];
 for(const [startDate,endDate] of periods){
  const report=buildAttendanceExportReport({employeeId:'E1',employeeName:'測試',startDate,endDate,rows:sampleRows(),today:new Date(2028,0,1)});
  const sheets=payrollWorkbookSheets(report);
  for(const sheet of sheets)for(const row of sheet.rows)if(row)for(const cell of row)if(cell?.f)assert.doesNotMatch(cell.f,/[<>]/,sheet.name+' '+startDate);
  const blob=createPayrollXlsx(report);
  assert.ok(blob.size>15000);
  const bytes=new Uint8Array(await blob.arrayBuffer()),decoder=new TextDecoder(),parts=new Map();
  for(let p=0;p<bytes.length-30;){
   const dv=new DataView(bytes.buffer,bytes.byteOffset+p);
   if(dv.getUint32(0,true)!==0x04034b50)break;
   const nameLen=dv.getUint16(26,true),extra=dv.getUint16(28,true),size=dv.getUint32(18,true),data=p+30+nameLen+extra;
   parts.set(decoder.decode(bytes.slice(p+30,p+30+nameLen)),decoder.decode(bytes.slice(data,data+size)));
   p=data+size;
  }
  assert.equal(parts.size,9);
  const basis=parts.get('xl/worksheets/sheet3.xml'),notice=parts.get('xl/worksheets/sheet4.xml');
  assert.match(basis,/COUNT\(B30:B36\)=7/);
  assert.match(notice,/NOT\(SIGN\(SUM\(B13:B15\)-B16\)=-1\)/);
  assert.match(basis,/r="B30" t="inlineStr" s="16"/);
  assert.match(notice,/r="B16" t="str" s="9"/);
  if(startDate==='2027-01-01'){assert.match(sheets[2].rows[31][2].f,/B26/);assert.match(sheets[2].rows[30][2].f,/B22/);}
  if(!['2026-12-01','2027-01-01'].includes(startDate)||endDate==='2027-01-31'&&startDate==='2026-12-01')assert.equal(sheets[2].rows[29][2].f,'""');
 }
});

test('grade lists use supported period-specific same-sheet ranges and retain manual confirmed deductions',async()=>{
 const make=(startDate,endDate)=>buildAttendanceExportReport({employeeId:'E1',startDate,endDate,rows:sampleRows(),today:new Date(2028,0,1)});
 const report=make('2026-12-01','2026-12-31'),[summary,,basis,notice]=payrollWorkbookSheets(report);
 assert.deepEqual(basis.validations,[{ref:'B24',values:['人工核對','一般全月已核對']},{ref:'B25',range:'$A$50:$A$60'},{ref:'B26',range:'$B$50:$B$107'}]);
 assert.equal(basis.rows[49][0].v,29500);assert.equal(basis.rows[59][0].v,45800);assert.equal(basis.rows[106][1].v,313000);
 assert.deepEqual(basis.rows[24][1],{v:'',s:16});assert.deepEqual(basis.rows[25][1],{v:'',s:16});
 assert.match(basis.rows[46][2].f,/MATCH\(B28/);assert.match(basis.rows[47][2].f,/INDEX\(\$B\$50:\$B\$107/);
 assert.match(summary.rows[24][1].f,/計算依據.*C47/);assert.match(summary.rows[25][1].f,/計算依據.*C48/);
 assert.match(summary.rows[28][1].f,/B5="月薪制"/);assert.match(summary.rows[28][4].f,/SUMIFS/);
 assert.match(notice.rows[10][1].f,/COUNTIFS/);assert.match(notice.rows[16][1].f,/COUNT\(B13:B15\)=3/);
 assert.equal(notice.rows[16][1].cached,null);assert.equal(notice.rows[17][1].cached,null);
 const xml=new TextDecoder().decode(await createPayrollXlsx(report).arrayBuffer());
 assert.match(xml,/sqref="B25"><formula1>\$A\$50:\$A\$60<\/formula1>/);
 assert.match(xml,/sqref="B26"><formula1>\$B\$50:\$B\$107<\/formula1>/);
 const next=payrollWorkbookSheets(make('2027-01-01','2027-01-31'))[2];
 assert.deepEqual(next.validations,[{ref:'B24',values:['人工核對','一般全月已核對']},{ref:'B25',range:'$A$50:$A$59'},{ref:'B26',range:'$B$50:$B$106'},{ref:'B22',range:'$C$50:$C$61'}]);assert.match(next.rows[47][2].f,/INDEX\(\$B\$50:\$B\$106/);assert.equal(next.rows[60][2].v,50600);
 const partial=payrollWorkbookSheets(make('2026-12-01','2026-12-03'));
 assert.equal(partial[0].rows[28][1].f,'""');assert.equal(partial[2].validations.length,1);assert.equal(partial[2].rows[46][2].f,'""');
});
test('grade range validation rejects arbitrary formulas, external ranges and mixed input',()=>{
 for(const validation of [{ref:'B25',range:'INDIRECT("A1")'},{ref:'B25',range:"'Other'!$A$1:$A$2"},{ref:'B25',range:'$A$2:$B$3'},{ref:'B25',range:'$A$3:$A$2'},{ref:'B25',range:'$A$1:$A$2',values:['a']}]){
  assert.throws(()=>buildStyledXlsx([{name:'測試',rows:[[{v:'a'}]],validations:[validation]}]),/Excel 下拉選單格式無效/);
 }
});

test('separate wage cells fail closed and leave review never changes manually confirmed amounts',async()=>{
 const rows=[{...sampleRows()[0],date:'2026-11-02',leaveType:'sick',leaveMinutes:120},{...sampleRows()[0],date:'2026-11-03',leaveType:'familyCare',leaveMinutes:60}];
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-01',endDate:'2026-11-30',rows,today:new Date(2028,0,1)});
 const [summary,detail,basis,notice]=payrollWorkbookSheets(report);
 assert.deepEqual(summary.rows[4][4],{v:'',s:16});assert.deepEqual(summary.rows[5][1],{v:'',s:16});
 assert.match(summary.rows[5][4].f,/B5="時薪制",ISNUMBER\(E5\),SIGN\(E5\)=1,B6=""/);
 assert.match(summary.rows[6][4].f,/兩欄皆有值/);
 assert.match(detail.rows[detail.totalRow-1][8].f,/ISNUMBER\('試算總覽'!\$E\$6\)/);
 assert.match(summary.rows[28][1].f,/ISNUMBER\(E6\)/);
 assert.match(notice.rows[4][5].f,/E5/);
 assert.equal(basis.rows[112][0].v,'2026-11-02｜病假');assert.equal(basis.rows[113][0].v,'2026-11-03｜家庭照顧假');
 assert.deepEqual(basis.rows[112][2],{v:'待核對',s:20});
 assert.match(basis.rows[110][1].f,/COUNTIF\(C113:C114,"全薪已核"\)/);
 assert.equal(basis.validations.filter(v=>v.ref==='C113'||v.ref==='C114').length,2);
 assert.match(notice.rows[18][1].f,/B111/);assert.equal(notice.rows[12][1].v,'');assert.equal(notice.rows[17][1].cached,null);
 assert.doesNotMatch(notice.rows[17][1].f,/B111/);
 const xml=new TextDecoder().decode(await createPayrollXlsx(report).arrayBuffer());
 assert.match(xml,/r="E5" t="inlineStr" s="16"/);assert.match(xml,/sqref="C113"/);
 const empty=payrollWorkbookSheets(buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-01',endDate:'2026-11-01',rows:[],today:new Date(2028,0,1)}))[2];
 assert.match(empty.rows[110][1].f,/無已登記請假/);
});

test('annual leave is full-pay under article 39, not an unpaid leave review choice',async()=>{
 const rows=[{...sampleRows()[0],date:'2026-11-02',leaveType:'annual',leaveMinutes:120}];
 const report=buildAttendanceExportReport({employeeId:'E1',startDate:'2026-11-01',endDate:'2026-11-30',rows,today:new Date(2028,0,1)});
 const [,,basis,notice]=payrollWorkbookSheets(report);
 assert.match(basis.rows[112][1].v,/依法全薪.*不扣薪/);
 assert.deepEqual(basis.validations.find(v=>v.ref==='C113').values,['待核對','全薪已核']);
 assert.match(basis.rows[110][1].f,/C113="全薪已核"/);
 assert.equal(notice.rows[12][1].v,'');assert.equal(notice.rows[17][1].cached,null);
 assert.ok(createPayrollXlsx(report).size>15000);
});
