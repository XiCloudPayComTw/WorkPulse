import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {buildAttendanceExportReport,payrollScheduleReference} from '../src/features/payroll/payroll.js';
import {createPayrollHtml,calculatePayrollSnapshot,PAY_ITEMS,DEDUCT_ITEMS} from '../src/features/payroll/payroll-html.js';
import {resolvePayroll} from '../src/features/payroll/payroll-automation.js';
import {payrollNoticeModel,renderPayrollNoticeCanvas} from '../src/features/payroll/payroll-notice.js';
import {payrollInsuranceRules,payrollInsuranceReferenceRules} from '../src/features/payroll/excel/formulas.js';

const row=(date,dayType,workedMinutes,overtimeMinutes,leaveType='none',leaveMinutes=0)=>({employeeId:'fake-1',date,dayType,workedMinutes,overtimeMinutes,leaveType,leaveMinutes,breakMinutes:0,startTime:workedMinutes?'08:00':'',endTime:workedMinutes?'20:00':'',notes:'<script>測試</script>',revision:1});
const report=buildAttendanceExportReport({employeeId:'fake-1',employeeName:'測試員工 </script><img src=x onerror=alert(1)>',startDate:'2026-11-01',endDate:'2026-11-30',payDate:'2026-12-05',today:new Date('2026-12-17T12:00:00Z'),rows:[
 row('2026-11-01','workday',600,120),row('2026-11-02','rest',480,480),row('2026-11-03','holiday',120,120),row('2026-11-04','workday',0,0,'annual',480),row('2026-11-05','workday',240,0,'annual',240),row('2026-11-06','weekly',480,480)]});
const rules=payrollInsuranceRules(report.startDate,report.endDate);
const input={mode:'monthly',wage:'48000',allowance:0,attendanceTarget:0,attendanceBonus:0,regularAdditional:0,wageBasisChecked:true,payDate:'2026-12-05'};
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
 const filled={...amounts,...input,base:48000,overtime:800,insurance:0,baseConditionChecked:true,reviewChecked:true,reviewNote:'核對完畢',confirmed:true,annualChecked:true,annualStart:'2026-07-01',annualEnd:'2027-06-30',annualAllowance:80,annualUsed:12,annualCarry:8,annualSettlement:0,annualAdjustment:0,annualNote:'已核對全年帳本'};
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
test('單檔 HTML 資料安全脫逸、三分頁、禁止網路，內嵌純函式可獨立執行',()=>{
 const html=createPayrollHtml(report,input);
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.doesNotMatch(html,/<img src=x|<script>測試/);
 for(const label of ['薪資結算','出勤與計算明細','計算依據','員工通知單','另存可編輯 HTML','特休','截圖／下載 PNG','複製圖片'])assert.ok(html.includes(label));
 const json=html.match(/<script type="application\/json" id="wp-payroll-data">([\s\S]*?)<\/script>/)[1];
 assert.equal(JSON.parse(json).report.employeeName,report.employeeName);assert.equal(JSON.parse(json).inputs.wage,'48000');
 const calc=vm.runInNewContext('('+calculatePayrollSnapshot.toString()+')');
 assert.equal(calc(report,input,rules).rate,200);
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];assert.doesNotThrow(()=>new vm.Script(script));
 assert.doesNotMatch(script,/\b(?:fetch|XMLHttpRequest|localStorage|indexedDB|google\.script)\b/);
});

test('完整月薪自動連動；需明確確認適用，時薪／部分月不自動核定，手動本薪與扣款分離',()=>{
 let a=calculatePayrollSnapshot(report,{...input,baseMode:'auto',base:'12345'},rules);
 assert.equal(a.amounts.base,48000);assert.ok(a.errors.some(e=>e.includes('原約定月薪本期適用')));
 a=calculatePayrollSnapshot(report,{...input,baseMode:'auto',wage:'51000',baseConditionChecked:true},rules);assert.equal(a.amounts.base,51000);
 const partial={...report,startDate:'2026-11-02'};assert.equal(calculatePayrollSnapshot(partial,{...input,baseMode:'auto'},null).amounts.base,null);
 const agreed={...input,baseMode:'auto',baseConditionChecked:true,partialBaseChecked:true,partialBaseReason:'本期依約全額給付'};
 const partialConfirmed=calculatePayrollSnapshot(partial,agreed,rules);assert.equal(partialConfirmed.amounts.base,48000);assert.ok(!partialConfirmed.errors.some(e=>e.includes('非完整月份')));
 assert.equal(partialConfirmed.ins.labor,null); // 部分月份保費不自動估算
 assert.equal(calculatePayrollSnapshot(partial,{...agreed,partialBaseReason:''},rules).amounts.base,null);
 assert.equal(calculatePayrollSnapshot({...partial,rosterReview:'期中到職，請核對本薪'},agreed,rules).amounts.base,null);
 assert.equal(calculatePayrollSnapshot(report,{...input,mode:'hourly',baseMode:'auto'},rules).amounts.base,null);
 const manual={...input,baseMode:'manual',base:40000,leaveDeduct:200};
 a=calculatePayrollSnapshot(report,manual,rules);assert.equal(a.amounts.base,40000);assert.ok(a.errors.some(e=>e.includes('人工核定本薪')));assert.ok(a.errors.some(e=>e.includes('重複扣薪')));assert.ok(a.errors.some(e=>e.includes('不得扣特休')));
 a=calculatePayrollSnapshot(report,{...manual,baseReason:'人工核對到職日',leaveSeparateChecked:true,leaveDeduct:0},rules);assert.ok(!a.errors.some(e=>e.includes('重複扣薪')||e.includes('人工核定本薪')));
});
test('級距建議與實際選擇分開、2026/2027 依期間、未知及特殊級距不推算',()=>{
 const i={...input,baseMode:'auto',standardInsurance:true,insuranceWage:40000,laborGrade:'40100',healthGrade:'40100',dependents:'0',labor:123,health:234};
 let a=calculatePayrollSnapshot(report,i,rules);assert.equal(a.insuranceDetails.laborSuggested,40100);assert.equal(a.insuranceDetails.healthSuggested,40100);assert.equal(a.ins.labor,922);assert.equal(a.ins.employment,80);assert.equal(a.ins.health,622);assert.equal(a.amounts.labor,123);assert.equal(a.amounts.health,234);
 assert.equal(a.employer.health,1940);assert.equal(a.employer.labor,3228);assert.equal(a.employer.employment,281);assert.equal(a.cost,null);
 a=calculatePayrollSnapshot(report,{...i,laborGrade:'other',laborGradeOther:'40100',healthGrade:'45800'},rules);assert.equal(a.ins.labor,null);assert.equal(a.insuranceDetails.laborGrade.value,40100);assert.equal(a.ins.health,710);
 a=calculatePayrollSnapshot(report,{...i,standardInsurance:false},rules);assert.equal(a.ins.labor,null);assert.equal(a.insuranceDetails.laborSuggested,40100);
 const future={...report,startDate:'2027-01-01',endDate:'2027-01-31'};
 a=calculatePayrollSnapshot(future,i,payrollInsuranceRules(future.startDate,future.endDate));assert.equal(a.ins.labor,962);assert.equal(a.ins.employment,null);assert.equal(a.ins.health,622);assert.equal(a.insuranceDetails.healthSuggested,40100);
 const newRules=payrollInsuranceRules(future.startDate,future.endDate);
 a=calculatePayrollSnapshot(future,{...i,wage:50600,laborGrade:45800,employmentGrade:50600,healthGrade:50600},newRules);assert.equal(a.ins.labor,1099);assert.equal(a.ins.employment,101);assert.equal(a.ins.health,785);
 a=calculatePayrollSnapshot(future,{...i,laborGrade:30900,employmentGrade:30900,healthGrade:30900,dependents:1},newRules);assert.deepEqual(a.ins,{labor:742,employment:62,health:958});
 a=calculatePayrollSnapshot(future,{...i,employmentGrade:30300},newRules);assert.equal(a.ins.employment,null);
});
test('出勤分析、排班與公司成本不推定缺值；雇主負擔不進員工扣款',()=>{
 const all=Object.fromEntries([...PAY_ITEMS,...DEDUCT_ITEMS].map(([k])=>[k,0]));const i={...all,...input,baseMode:'auto',standardInsurance:true,laborGrade:40100,healthGrade:40100,dependents:0,employerPension:2400,employerOccupational:100,employerOther:0,expectedDays:22,expectedHours:176,scheduleChecked:true};
 let a=calculatePayrollSnapshot(report,i,rules);assert.equal(a.totals.actualDays,4);assert.equal(a.totals.workdayOT,120);assert.equal(a.totals.restWork,480);assert.equal(a.totals.holidayWork,120);assert.equal(a.totals.annualDays,2);assert.equal(a.expectedDays,22);assert.equal(a.expectedHours,176);
 assert.equal(a.net,48000);assert.equal(a.deduction,0);assert.equal(a.cost,48000+3228+281+1940+2400+100);
 a=calculatePayrollSnapshot(report,{...i,scheduleChecked:false,employerOther:''},rules);assert.equal(a.expectedDays,null);assert.equal(a.cost,null);
});
test('通知單與 PNG 共用資料，不含會計核對、雇主成本，零項可選擇隱藏；草稿不可假裝正式',()=>{
 const all=Object.fromEntries([...PAY_ITEMS,...DEDUCT_ITEMS].map(([k])=>[k,0]));
 const i={...all,...input,baseMode:'auto',employeeNote:'員工說明',reviewNote:'PRIVATE_ACCOUNTING_ONLY',employerOther:987654};
 const s=calculatePayrollSnapshot(report,i,rules),m=payrollNoticeModel(report,i,s,PAY_ITEMS,DEDUCT_ITEMS,true);
 assert.equal(m.status,'草稿 · 尚未核定');assert.equal(m.gross.length,1);assert.equal(m.deduct.length,0);
 assert.ok(m.meta.some(([k,v])=>k.includes('約定')&&v.includes('48,000')));
 const encoded=JSON.stringify(m);assert.doesNotMatch(encoded,/PRIVATE_ACCOUNTING_ONLY|987654/);assert.match(encoded,/員工說明/);
 // 模擬 Canvas 文字量測，確認完整資料與核定狀態皆實際繪製且畫布為高解析度。
 const drawn=[];const canvas={width:0,height:0,getContext:()=>({measureText:t=>({width:Array.from(t).length*12}),scale(){},fillRect(){},fillText(t){drawn.push(t)}})};
 const draw=vm.runInNewContext('('+renderPayrollNoticeCanvas.toString()+')',{document:{createElement:()=>canvas}});
 assert.equal(draw(m),canvas);assert.equal(canvas.width,1080);assert.equal(canvas.height,1920);assert.ok(drawn.join('').includes('草稿 · 尚未核定'));assert.ok(drawn.join('').includes('員工說明'));assert.doesNotMatch(drawn.join(''),/PRIVATE_ACCOUNTING_ONLY/);
});

test('v0.41.8 查表與計費分離：部分月、暫列月薪、最小及上限、年度正式表',()=>{
 const part={...report,startDate:'2026-11-02',endDate:'2026-11-28',isPartialMonth:true},partRules=payrollInsuranceReferenceRules(part.startDate,part.endDate);
 const i={...input,wage:35000,standardInsurance:true,laborGrade:36300,healthGrade:36300,dependents:0};
 let a=calculatePayrollSnapshot(part,i,partRules);
 assert.equal(a.insuranceDetails.referenceSource,'wage');assert.equal(a.insuranceDetails.laborSuggested,36300);
 assert.deepEqual(a.insuranceDetails.laborCandidates,[33300,34800,36300,38200,40100]);
 assert.deepEqual(a.insuranceDetails.healthCandidates,[33300,34800,36300,38200,40100]);
 assert.deepEqual(a.ins,{labor:null,employment:null,health:null});
 a=calculatePayrollSnapshot(report,{...i,insuranceWage:29500,standardInsurance:false},rules);
 assert.equal(a.insuranceDetails.referenceSource,'declared');assert.deepEqual(a.insuranceDetails.laborCandidates,[29500,30300,31800,33300,34800]);
 a=calculatePayrollSnapshot(report,{...i,insuranceWage:80000},rules);
 assert.equal(a.insuranceDetails.laborSuggested,45800);assert.deepEqual(a.insuranceDetails.laborCandidates,[38200,40100,42000,43900,45800]);assert.equal(a.insuranceDetails.healthSuggested,80200);
 const future={...report,startDate:'2027-01-01',endDate:'2027-01-31'},next=payrollInsuranceReferenceRules(future.startDate,future.endDate);
 assert.equal(next.health.length,57);assert.deepEqual(next.health.slice(0,3),[30900,31800,33300]);assert.equal(next.health.at(-1),313000);
 a=calculatePayrollSnapshot(future,i,next);
 assert.equal(a.insuranceDetails.healthProvisional,false);assert.equal(a.insuranceDetails.healthSuggested,36300);assert.equal(a.ins.labor,871);assert.equal(a.ins.health,563);assert.equal(a.ins.employment,null);
 assert.equal(payrollInsuranceReferenceRules('2026-12-01','2027-01-31'),null);
 assert.equal(payrollInsuranceReferenceRules('2025-12-01','2025-12-31'),null);
 assert.equal(payrollInsuranceReferenceRules('2026-02-30','2026-03-01'),null);
 const html=createPayrollHtml(part,i);
 assert.equal(JSON.parse(html.match(/id="wp-payroll-data">([\s\S]*?)<\/script>/)[1]).insurance.year,2026);
});
test('獎金輸入只計一次應發；全部、部分及不列入只改正常工資基準',()=>{
 const values={...Object.fromEntries([...PAY_ITEMS,...DEDUCT_ITEMS].map(([k])=>[k,0])),...input,baseMode:'auto',bonus:2400,otherGross:1200};
 const calc=(mode,amount)=>calculatePayrollSnapshot(report,{...values,regularAdditionalMode:mode,regularAdditional:amount},rules);
 for(const [mode,amount,rate] of [['none',1000,200],['all',0,215],['custom',1200,205],[undefined,1200,205]]){
  const a=calc(mode,amount);assert.equal(a.rate,rate);assert.equal(a.gross,51600);assert.equal(a.net,51600);
 }
 assert.equal(calc('custom',4000).errors.some(e=>e.includes('不可超過獎金')),true);
 assert.equal(calc('',0).rate,null);
 const unknown=calculatePayrollSnapshot(report,{...values,bonus:'',regularAdditionalMode:'all'},rules);assert.equal(unknown.rate,null);assert.equal(unknown.gross,null);
});

test('v0.41.9 舊時間格式不漏算：21 天 173.17 小時，真正跨午夜仍待核對',()=>{
 const dates=Array.from({length:30},(_,n)=>'2026-12-'+String(n+1).padStart(2,'0')).filter(d=>![0,6].includes(new Date(d+'T00:00:00Z').getUTCDay())&&d!=='2026-12-25');
 const rows=dates.map((date,i)=>({...row(date,'workday',480,0),startTime:i>=11?'8:30':'08:30',endTime:i===0?'22:40':'17:30',breakMinutes:60}));
 // 5 小時 10 分的額外工時分散至前三天，維持單日 12 小時上限。
 for(let i=0;i<3;i++){const extra=[120,120,70][i];Object.assign(rows[i],{workedMinutes:480+extra,overtimeMinutes:extra,endTime:['19:30','19:30','18:40'][i]});}
 const r=buildAttendanceExportReport({employeeId:'fake-1',startDate:'2026-12-01',endDate:'2026-12-30',rows,today:new Date(2027,0,1)});
 assert.equal(r.workedDays,21);assert.equal(r.workHours,173.17);assert.equal(r.manualReviewDays,0);assert.equal(r.rows.find(x=>x.date===dates[11]).startTime,'08:30');
 const s=calculatePayrollSnapshot(r,input,rules);assert.equal(s.totals.actualDays,21);assert.equal(s.totals.work,10390);assert.equal(s.totals.review,0);
 const old={...r,rows:r.rows.map(x=>({...x,startTime:x.startTime==='08:30'?'8:30':x.startTime}))};assert.equal(calculatePayrollSnapshot(old,input,rules).totals.actualDays,21);
 const bad=buildAttendanceExportReport({employeeId:'fake-1',startDate:dates[0],endDate:dates[0],rows:[{...rows[0],startTime:'25:00' }],today:new Date(2027,0,1)});assert.equal(bad.manualReviewDays,1);assert.equal(calculatePayrollSnapshot(bad,input,rules).totals.actualDays,0);
 const overnight=buildAttendanceExportReport({employeeId:'fake-1',startDate:dates[0],endDate:dates[0],rows:[{...rows[0],startTime:'22:00',endTime:'6:00'}],today:new Date(2027,0,1)});assert.equal(overnight.manualReviewDays,1);
});
test('v0.41.9 班表參考需明確確認；正常休息日不算缺勤、特殊排班保留人工',()=>{
 const dates=Array.from({length:31},(_,i)=>'2026-12-'+String(i+1).padStart(2,'0'));
 const rows=dates.filter(d=>![0,6].includes(new Date(d+'T00:00:00Z').getUTCDay())&&d!=='2026-12-25').map(date=>({...row(date,'workday',480,0),startTime:'8:30',endTime:'17:30',breakMinutes:60}));
 let r=buildAttendanceExportReport({employeeId:'fake-1',startDate:dates[0],endDate:dates.at(-1),rows,today:new Date(2027,0,1)});
 const ref=payrollScheduleReference(r);assert.equal(ref.days,22);assert.equal(ref.hours,176);assert.equal(payrollScheduleReference({...r,rosterReview:'期中到職'}),null);
 const data=JSON.parse(createPayrollHtml(r).match(/id="wp-payroll-data">([\s\S]*?)<\/script>/)[1]);assert.equal(data.inputs.expectedDays,'22');assert.equal(data.inputs.expectedHours,'176');assert.equal(data.inputs.scheduleMode,'auto');assert.notEqual(data.inputs.scheduleChecked,true);
 r=data.report;let i={...input,attendanceTarget:1000,attendanceBonus:undefined,attendancePolicyChecked:true,scheduleMode:'auto',expectedDays:22,expectedHours:176};
 let s=resolvePayroll({report:r,inputs:i},rules,calculatePayrollSnapshot);assert.equal(s.missingToReview,9);assert.equal(s.expectedDays,null);assert.equal(s.ref.attendanceBonus,null);assert.equal(s.rate,null);
 i={...i,scheduleChecked:true};s=resolvePayroll({report:r,inputs:i},rules,calculatePayrollSnapshot);assert.equal(s.missingToReview,0);assert.equal(s.pendingReview,0);assert.equal(s.ref.attendanceBonus,1000);assert.equal(s.ref.overtime,0);assert.equal(s.totals.actualDays,22);
 s=resolvePayroll({report:r,inputs:{...i,scheduleMode:'manual'}},rules,calculatePayrollSnapshot);assert.equal(s.missingToReview,9);assert.equal(s.ref.attendanceBonus,null);
 const missing={...r,rows:r.rows.map(x=>x.date===rows[0].date?{...x,status:'未登記'}:x)};s=resolvePayroll({report:missing,inputs:i},rules,calculatePayrollSnapshot);assert.equal(s.missingToReview,1);assert.equal(s.ref.attendanceBonus,null);
});
