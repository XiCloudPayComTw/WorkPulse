import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {buildAttendanceExportReport} from '../src/features/payroll/payroll.js';
import {createPayrollHtml,calculatePayrollSnapshot,PAY_ITEMS,DEDUCT_ITEMS} from '../src/features/payroll/payroll-html.js';
import {payrollInsuranceRules} from '../src/features/payroll/excel/formulas.js';

const row=(date,dayType,workedMinutes,overtimeMinutes,leaveType='none',leaveMinutes=0)=>({employeeId:'fake-1',date,dayType,workedMinutes,overtimeMinutes,leaveType,leaveMinutes,breakMinutes:0,startTime:workedMinutes?'08:00':'',endTime:workedMinutes?'20:00':'',notes:'<script>測試</script>',revision:1});
const report=buildAttendanceExportReport({employeeId:'fake-1',employeeName:'測試員工 </script><img src=x onerror=alert(1)>',startDate:'2026-11-01',endDate:'2026-11-30',payDate:'2026-12-05',today:new Date('2026-12-17T12:00:00Z'),rows:[
 row('2026-11-01','workday',600,120),row('2026-11-02','rest',480,480),row('2026-11-03','holiday',120,120),row('2026-11-04','workday',0,0,'annual',480),row('2026-11-05','workday',240,0,'annual',240),row('2026-11-06','weekly',480,480)]});
const rules=payrollInsuranceRules(report.startDate,report.endDate);
const input={mode:'monthly',wage:'48000',payDate:'2026-12-05'};
test('離線試算：一般日、休息日、月薪假日加給分開；特休不算實際工時或加班，未知日不算零',()=>{
 const r=calculatePayrollSnapshot(report,input,rules);
 assert.equal(r.rate,200);assert.equal(r.baseRef,48000);
 assert.equal(r.rows[0].reference,533.33);assert.equal(r.rows[1].reference,2533.33);assert.equal(r.rows[2].reference,1600);
 assert.equal(r.rows[3].reference,0);assert.equal(r.rows[5].reference,null);assert.equal(r.rows[6].reference,null);
 assert.equal(r.totals.annual,720);assert.equal(r.totals.work,1440);assert.equal(r.pending,25);assert.equal(r.balance,null);assert.equal(r.net,null);
});
test('時薪特休以已登記有薪時數獨立計算參考，休息日及假日不擅算',()=>{
 const r=calculatePayrollSnapshot(report,{...input,mode:'hourly',wage:200},rules);
 assert.equal(r.baseRef,4800);assert.equal(r.rows[1].reference,null);assert.equal(r.rows[2].reference,null);assert.equal(r.totals.annual,720);
});
test('核定金額不可空白；特休不得扣薪，已核對帳本才給餘額',()=>{
 const amounts=Object.fromEntries([...PAY_ITEMS,...DEDUCT_ITEMS].map(([k])=>[k,'0']));
 const filled={...amounts,...input,base:48000,overtime:800,insurance:0,reviewChecked:true,reviewNote:'核對完畢',confirmed:true,annualChecked:true,annualStart:'2026-07-01',annualEnd:'2027-06-30',annualAllowance:80,annualUsed:12,annualCarry:8,annualSettlement:0,annualAdjustment:0,annualNote:'已核對全年帳本'};
 const r=calculatePayrollSnapshot(report,filled,rules);assert.equal(r.net,48800);assert.equal(r.balance,76);assert.equal(r.confirmed,true);
 assert.equal(calculatePayrollSnapshot(report,{...filled,labor:''},rules).confirmed,false);
 assert.equal(calculatePayrollSnapshot(report,{...filled,leaveDeduct:1},rules).confirmed,false);
 assert.equal(calculatePayrollSnapshot(report,{...filled,annualNote:''},rules).balance,null);
 assert.equal(calculatePayrollSnapshot(report,{...filled,reviewChecked:false},rules).confirmed,false);
});
test('部分月份及未知投保條件不給完整月薪或保費參考',()=>{
 const r=calculatePayrollSnapshot({...report,startDate:'2026-11-02'}, {...input,standardInsurance:true,laborGrade:29500,healthGrade:29500,dependents:0},null);
 assert.equal(r.baseRef,null);assert.equal(r.ins.labor,null);assert.equal(r.ins.health,null);
});
test('單檔 HTML 資料安全脫逸、四分頁、禁止網路，內嵌純函式可獨立執行',()=>{
 const html=createPayrollHtml(report,input);
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.doesNotMatch(html,/<img src=x|<script>測試/);
 for(const label of ['試算總覽','出勤明細','計算依據','員工通知單','另存可編輯 HTML','特休'])assert.ok(html.includes(label));
 const json=html.match(/<script type="application\/json" id="wp-payroll-data">([\s\S]*?)<\/script>/)[1];
 assert.equal(JSON.parse(json).report.employeeName,report.employeeName);assert.equal(JSON.parse(json).inputs.wage,'48000');
 const calc=vm.runInNewContext('('+calculatePayrollSnapshot.toString()+')');
 assert.equal(calc(report,input,rules).rate,200);
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new vm.Script(script));
 assert.doesNotMatch(script,/\b(?:fetch|XMLHttpRequest|localStorage|indexedDB|google\.script)\b/);
});
