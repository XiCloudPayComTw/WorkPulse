// v0.40.0 使用模擬人員，驗證離線邊界、跨月設定、未知值、圖片分頁及原圖來源。
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createJournalHtml} from '../src/features/reports/journal-html.js';
import {buildReport} from '../src/features/reports/reports.js';
import {operationProgress} from '../src/app/loading.js';
import {mobileSkeleton} from '../src/app/mobile-workflow.js';
import {PAY_ITEMS,DEDUCT_ITEMS,createBatchPayrollHtml,calculatePayrollSnapshot} from '../src/features/payroll/payroll-html.js';
import {resolvePayroll,payrollProfiles} from '../src/features/payroll/payroll-automation.js';
import {payrollNoticeModel,renderPayrollNoticeCanvas} from '../src/features/payroll/payroll-notice.js';
import {zip} from '../src/shared/xlsx.js';
const report={employeeId:'one',employeeName:'員工甲',startDate:'2026-11-01',endDate:'2026-11-30',days:30,rows:[]};
const row={status:'已登記',workedMinutes:540,overtimeMinutes:60,dayType:'workday',startTime:'08:00',endTime:'18:00',breakMinutes:60,leaveMinutes:0,leaveType:'none'};
const calc=(rows,values={})=>resolvePayroll({report:{...report,rows},inputs:{mode:'monthly',wage:'36000',allowance:0,attendanceTarget:0,regularAdditional:0,wageBasisChecked:true,...values}},null,calculatePayrollSnapshot);
test('精簡操作進度、骨架及載入訊息脫逸',()=>{
 assert.match(operationProgress(),/wp-operation-progress/);assert.doesNotMatch(operationProgress()+mobileSkeleton('讀取'),/data:image|wp-badge/);assert.match(mobileSkeleton('讀取'),/wp-skeleton-layout/);
 assert.ok(mobileSkeleton('<x>').includes('&lt;x&gt;'));
});
test('日誌工作報告只含指定篩選結果並完整呈現交付與明日計畫',()=>{
 const a={employeeId:'one',date:'2026-11-03',note:'<script>injection</script>',tomorrow:'再驗收',tasks:[{project:'店一',category:'現場',status:'done',hours:2.5,result:'配置圖'}]};
 const r=buildReport([a,{...a,employeeId:'two',note:'不可匯出'}],[{id:'one',name:'員工甲'}],[],{employeeId:'one'});
 const html=createJournalHtml(r,'11 月',{done:'已完成'});
 for(const t of ['配置圖','再驗收','2.5 h','100%','&lt;script&gt;','店一','員工甲'])assert.ok(html.includes(t),t);
 assert.doesNotMatch(html,/不可匯出|<script>injection|https?:\/\//);
 new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);assert.throws(()=>createJournalHtml({rows:[]},''));
});
test('出勤無例外才自動計加給，漏登與無資料不得填零，人工原因及特休保護',()=>{
 const missing={status:'未登記'};
 assert.equal(calc([row]).amounts.overtime,200);
 assert.equal(calc([row,missing]).amounts.overtime,null);
 assert.equal(calc([row,missing],{coverageChecked:true}).amounts.overtime,200);
 assert.equal(calc([missing],{coverageChecked:true}).amounts.overtime,null);
 assert.ok(calc([row],{fixedManual:true}).errors.some(x=>x.includes('固定設定調整原因')));
 assert.ok(!calc([row],{fixedManual:true,fixedReason:'本月調薪'}).errors.some(x=>x.includes('固定設定調整原因')));
 const adjusted=calc([row],{overtimeManual:true,overtime:32});assert.equal(adjusted.amounts.overtime,32);assert.equal(adjusted.ref.overtime,200);assert.ok(adjusted.errors.some(x=>x.includes('人工調整原因')));
 const leave={...row,workedMinutes:0,overtimeMinutes:0,leaveType:'annual',leaveMinutes:480};
 assert.equal(calc([leave]).amounts.leaveDeduct,0);
 assert.equal(calc([{...leave,leaveType:'other'}]).amounts.leaveDeduct,null);
 assert.equal(calc([{...leave,leaveType:'other'}],{leaveHourlyRate:50,leaveRateChecked:true}).amounts.leaveDeduct,400);
});
test('離線設定白名單、跨人核對與重複拒絕，整批 HTML 沒有遠端程式',()=>{
 const m={report,inputs:{wage:'40000',mode:'monthly',bonus:40,reviewNote:'私密',confirmed:true}};
 const p=payrollProfiles([m]);assert.deepEqual(p.people[0].values,{wage:'40000',mode:'monthly'});assert.equal(payrollProfiles([m],p).length,1);
 assert.equal(payrollProfiles([m],p)[0][1].laborGrade,'');
 assert.throws(()=>payrollProfiles([m],{...p,people:[{...p.people[0],values:{mode:''}}]}));
 assert.throws(()=>payrollProfiles([m],{...p,people:p.people.concat(p.people)}));assert.throws(()=>payrollProfiles([{report:{...report,employeeName:'乙'}}],p));
 p.people[0].values.tax=0;assert.throws(()=>payrollProfiles([m],p));assert.throws(()=>createBatchPayrollHtml([report,report]));
 const html=createBatchPayrollHtml([report,{...report,employeeId:'two',employeeName:'乙</script>'}]);
 assert.doesNotMatch(html,/乙<\/script>|\bfetch\(|XMLHttpRequest|google\.script/);assert.match(html,/整批結算總覽/);
 new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
});
test('通知單固定直式長寬，高解析多頁保留末行，ZIP 不改 PNG 二進位',async()=>{
 const drawn=[],draw=vm.runInNewContext('('+renderPayrollNoticeCanvas.toString()+')',{document:{createElement:()=>({getContext:()=>({scale(){},fillRect(){},fillText(t){drawn.push(t)},measureText:t=>({width:Array.from(t).length*15})})})}});
 const model={person:'測試者',title:'通知單',period:'11 月',status:'草稿',net:'1,000',meta:[],gross:[],deduct:[],attendance:[],note:'內容'.repeat(900)+'\n最後一行',footer:'測試'};
 const member={report:{...report,employeeName:'測試者',rows:[row]},inputs:{mode:'monthly',wage:'36000',employeeNote:'員工可見補充'}};
 const normal=payrollNoticeModel(member.report,member.inputs,resolvePayroll(member,null,calculatePayrollSnapshot),PAY_ITEMS,DEDUCT_ITEMS);
 assert.equal(draw(normal,2).pageCount,1);
 const first=draw(model,4);assert.equal(first.width,2160);assert.equal(first.height,3840);assert.ok(first.pageCount>1);
 for(let i=1;i<first.pageCount;i++)draw(model,4,i);assert.ok(drawn.includes('最後一行'));
 const data=Uint8Array.of(137,80,78,71,255,0),out=zip([['a.png',data]],'application/zip');assert.deepEqual(new Uint8Array(await out.arrayBuffer()).slice(35,41),data);
});

test('v0.40.1 全勤獨立且以完整正常工時工資計算分鐘加班；未知及其他假別不擅扣',()=>{
 const values={attendanceTarget:1200,attendancePolicyChecked:true,allowance:2400,regularAdditional:0};
 const five={...row,workedMinutes:485,overtimeMinutes:5};
 let s=calc([five],values);
 assert.equal(s.amounts.attendanceBonus,1200);
 assert.equal(s.rate,165);assert.equal(s.amounts.overtime,18.33);
 assert.equal(calc([five],{...values,wageBasisChecked:false}).ref.overtime,null);
 const sick={...row,workedMinutes:0,overtimeMinutes:0,leaveType:'sick',leaveMinutes:480};
 s=calc([five,sick],values);assert.equal(s.ref.attendanceBonus,null);assert.equal(s.ref.overtime,null);
 s=calc([five,sick],{...values,attendanceBonusManual:true,attendanceBonus:1100,attendanceBonusReason:'依已核對規則'});
 assert.equal(s.rate,165);assert.equal(s.amounts.attendanceBonus,1100);assert.equal(s.attendanceFloor,1160);
 assert.ok(s.errors.some(e=>e.includes('全勤應發最低')));
 const protectedLeave={...sick,leaveType:'marriage'};
 assert.equal(calc([five,protectedLeave],values).amounts.attendanceBonus,1200);
 assert.equal(calc([five,sick],{...values,attendanceBonusManual:true,attendanceBonus:1160,attendanceBonusReason:'依已核對規則'}).errors.some(e=>e.includes('全勤應發最低')),false);
 assert.equal(calc([five],{...values,attendanceBonusManual:true,attendanceBonus:0,attendanceBonusReason:'測試'}).errors.some(e=>e.includes('低於已確認')),true);
 assert.equal(calc([five],{...values,overtimeManual:true,overtime:0,overtimeReason:'測試'}).errors.some(e=>e.includes('低於已核對')),true);
 assert.equal(calc([five],{attendanceTarget:'',wageBasisChecked:true}).ref.overtime,null);
});
test('v0.40.1 日誌分頁按人員 ID 隔離，同名也各自保留明細',()=>{
 const j=(id,n)=>({employeeId:id,date:'2026-11-03',tasks:[{project:'專案'+n,category:'現場',status:'done',hours:n,description:'個別工作'+n}]});
 const html=createJournalHtml(buildReport([j('one',1),j('two',2)],[{id:'one',name:'同名'},{id:'two',name:'同名'}]),'11 月');
 const individual=html.split(/<div class="person-panel" data-index="[12]" hidden>/).slice(1).map(v=>v.split('</main>')[0]);
 assert.equal(individual.length,2);
 assert.ok(individual.every(x=>!(x.includes('個別工作1')&&x.includes('個別工作2'))));
 assert.match(html,/列印全部人員/);
});

test('薪資核對指引區分缺漏與出勤異常，不以零或確認替代資料',()=>{
 const missing={status:'未登記'};
 let s=calc([row,missing],{attendanceTarget:0,coverageChecked:false});
 assert.ok(s.guidance.some(g=>g.target==='field-coverageChecked'&&g.level==='pending'));assert.equal(s.ref.overtime,null);
 s=calc([row,missing],{coverageChecked:true});
 assert.equal(s.ref.overtime,200);assert.ok(!s.guidance.some(g=>g.target==='field-coverageChecked'));
 s=calc([{...row,issues:['出勤異常']}],{coverageChecked:true});
 assert.ok(s.guidance.some(g=>g.target==='attendance'&&g.level==='error'));assert.equal(s.ref.overtime,null);
 assert.equal(s.amounts.labor,null);assert.equal(s.amounts.tax,null);assert.equal(s.confirmed,false);
 const html=createBatchPayrollHtml([report,{...report,employeeId:'two'}]),data=JSON.parse(html.match(/id="wp-payroll-data">([\s\S]*?)<\/script>/)[1]);
 for(const i of [data.inputs,data.others[0].inputs]){assert.equal(i.allowance,'0');assert.equal(i.bonus,'0');assert.equal(i.otherDeduct,'0');assert.equal(i.attendanceTarget,undefined);assert.equal(i.tax,undefined);assert.equal(i.pension,undefined);assert.equal(i.labor,undefined);}
});
