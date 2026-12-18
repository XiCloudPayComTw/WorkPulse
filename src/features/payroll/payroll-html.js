// 單檔離線薪資工作台。純計算與自包含執行器不得依賴網站、網路或瀏覽器持久儲存。
import {payrollInsuranceRules} from './excel/formulas.js';
import {calculatePayrollSnapshot} from './payroll-html-calculation.js';
import {payrollNoticeModel,renderPayrollNoticeCanvas} from './payroll-notice.js';
import {PAYROLL_HTML_TEMPLATE} from './payroll-html-template.js';
export {calculatePayrollSnapshot} from './payroll-html-calculation.js';

export const PAYROLL_HTML_VERSION='2026-12-18 / v0.39.4';
export const PAY_ITEMS=[['base','當期本薪（請假扣款前）'],['overtime','加班／假日加給'],['allowance','津貼'],['bonus','獎金'],['otherGross','其他應發']];
export const DEDUCT_ITEMS=[['labor','勞保'],['employment','就業保險'],['health','健保'],['leaveDeduct','其他假別扣款（不含特休）'],['pension','自提勞退'],['tax','所得稅'],['otherDeduct','其他扣款']];

function safeJson(value){return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));}

// 執行器同時支援初次下載及離線另存。輸入及員工資料皆以 textContent 呈現。
function offlinePayrollRuntime(calculate,makeNotice,drawNotice){
 const payload=document.querySelector('#wp-payroll-data');
 const original='<!doctype html>\n'+document.documentElement.outerHTML;
 const data=JSON.parse(payload.textContent),report=data.report,inputs={mode:'',payDate:report.payDate||'',...data.inputs};
 const $=id=>document.getElementById(id);
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const fmt=n=>n===null||n===undefined||n===''||!Number.isFinite(Number(n))?'待核對':Number(n).toLocaleString('zh-TW',{maximumFractionDigits:2});
 const cash=n=>n===null||n===undefined||n===''||!Number.isFinite(Number(n))?'待核對':'NT$ '+fmt(n);
 const h=n=>n===null||n===undefined?'—':fmt(n/60)+' h';
 const days=n=>n===null||n===undefined?'待核對':fmt(n)+' 天';
 const delta=(a,b)=>a===null||b===null?'待核對':cash(Math.round((a-b)*100)/100);
 const pair=(label,value)=>{const box=make('div',undefined,'pair');box.append(make('span',label),make('strong',value));return box;};
 const metric=(label,value,cls='metric')=>{const box=make('div',undefined,cls);box.append(make('span',label),make('strong',value));return box;};
 const set=(id,children)=>$(id).replaceChildren(...children);
 let tab='overview',filter='all',lastSnapshot=null,notice=null;
 const wholeMonth=calculate(report,{...inputs,mode:'monthly',wage:1},data.insurance).fullMonth;
 // 初始舊資料若已有不同本薪，保留人工核定，不無聲覆寫。
 if(!inputs.baseMode)inputs.baseMode=inputs.mode==='hourly'||!wholeMonth||inputs.base!==undefined&&inputs.base!==''&&Number(inputs.base)!==Number(inputs.wage)?'manual':'auto';
 for(const key of ['laborGrade','healthGrade']){
  const list=key==='laborGrade'?data.insurance?.labor:data.insurance?.health;
  if(inputs[key]!==undefined&&inputs[key]!==''&&inputs[key]!=='other'&&!list?.includes(Number(inputs[key]))){inputs[key+'Other']=inputs[key];inputs[key]='other';}
 }
 function invalidate(key){inputs.confirmed=false;inputs.confirmedAt='';if(key!=='reviewChecked'){inputs.reviewChecked=false;if($('field-reviewChecked'))$('field-reviewChecked').checked=false;}}
 function field(root,key,label,type='number',opts=[]){
  const el=make('label',undefined,type==='checkbox'?'check':type==='textarea'?'field wide-field':'field');el.id='wrap-'+key;el.append(make('span',label));let ctrl;
  if(type==='select'){ctrl=make('select');for(const [v,t] of opts){const opt=make('option',t);opt.value=v;ctrl.append(opt);}}
  else if(type==='textarea'){ctrl=make('textarea');ctrl.maxLength=key==='employeeNote'?2000:4000;}
  else {ctrl=make('input');ctrl.type=type;if(type==='number'){ctrl.min='0';ctrl.max='1000000000';ctrl.step='0.01';}}
  if(type==='checkbox')ctrl.checked=inputs[key]===true;else ctrl.value=inputs[key]??'';
  ctrl.id='field-'+key;ctrl.addEventListener(type==='checkbox'||type==='select'?'change':'input',()=>{
   const old=inputs[key];inputs[key]=type==='checkbox'?ctrl.checked:ctrl.value;
   if(key==='mode'){
    if(inputs.mode==='hourly'||!wholeMonth){inputs.baseMode='manual';}
    else if(inputs.mode==='monthly'&&!old&&!inputs.baseReason&&!inputs.base)inputs.baseMode='auto';
    $('field-baseMode').value=inputs.baseMode;
   }
   if(key==='baseMode'&&inputs.baseMode==='manual'&&(inputs.base===undefined||inputs.base==='')&&lastSnapshot?.baseRef!==null){inputs.base=lastSnapshot.baseRef;$('field-base').value=inputs.base??'';}
   if(['baseMode','mode','wage'].includes(key)){inputs.baseConditionChecked=false;if($('field-baseConditionChecked'))$('field-baseConditionChecked').checked=false;}
   if(['base','baseMode','baseReason','leaveDeduct','mode','wage'].includes(key)){inputs.leaveSeparateChecked=false;if($('field-leaveSeparateChecked'))$('field-leaveSeparateChecked').checked=false;}
   invalidate(key);render();
  });el.append(ctrl);root.append(el);return ctrl;
 }
 function table(headers,rows,cls=''){
  const t=make('table',undefined,cls),head=make('thead'),tr=make('tr');headers.forEach(x=>tr.append(make('th',x)));head.append(tr);t.append(head);
  const body=make('tbody');for(const row of rows){const r=make('tr');row.forEach(x=>{const td=make('td');if(x&&typeof x==='object'&&x.nodeType)td.append(x);else td.textContent=String(x??'—');r.append(td);});body.append(r);}t.append(body);return t;
 }
 function chart(id,parts,total){
  if(!(total>0)||parts.some(p=>p[1]<0)){set(id,[make('p','無可確認的比例資料','muted')]);return;}
  const bar=make('div',undefined,'bar'),legend=make('div',undefined,'bar-key');for(const [label,value,color] of parts){
   if(value>0){const segment=make('span');segment.style.width=(value/total*100)+'%';segment.style.background=color;bar.append(segment);}
   const l=make('span');const dot=make('i');dot.style.background=color;l.append(dot,document.createTextNode(label+' '+fmt(value)+' h（'+fmt(value/total*100)+'%）'));legend.append(l);
  }set(id,[bar,legend]);
 }
 const scheduleOptions=grades=>[['','請選擇實際級距'],...(grades||[]).map(n=>[String(n),fmt(n)+' 元']),['other','其他級距／人工核對']];
 $('person').textContent=report.employeeName;$('period').textContent=report.startDate+' 至 '+report.endDate;$('version').textContent=data.version;
 field($('basis'),'mode','薪制','select',[['','請選擇'],['monthly','月薪制'],['hourly','時薪制']]);field($('basis'),'wage','約定工資基準（元）');field($('basis'),'payDate','發薪日','date');
 field($('base-fields'),'baseMode','本薪核定方式','select',[['auto','沿用約定月薪'],['manual','人工核定']]);
 field($('base-fields'),'base','當期本薪（請假扣款前）');field($('base-fields'),'baseConditionChecked','已核對本期完整月受僱、原約定月薪適用','checkbox');
 field($('base-adjust'),'baseReason','人工調整原因','textarea');field($('base-adjust'),'leaveSeparateChecked','已確認人工本薪未先扣除下方其他假別扣款','checkbox');
 for(const [k,t] of data.payItems.filter(([k])=>k!=='base'))field($('pay-fields'),k,t);
 field($('insurance'),'standardInsurance','已核對一般全月受僱、投保身分與適用保費條件','checkbox');
 field($('insurance'),'insuranceWage','已核對月薪資總額（供級距建議）');
 field($('insurance'),'laborGrade','勞保實際投保級距','select',scheduleOptions(data.insurance?.labor));
 field($('insurance'),'laborGradeOther','自填勞保級距（人工核對）');
 field($('insurance'),'healthGrade','健保實際投保級距','select',scheduleOptions(data.insurance?.health));
 field($('insurance'),'healthGradeOther','自填健保級距（人工核對）');
 field($('insurance'),'dependents','健保計費眷口數','select',[['','請選擇'],...Array.from({length:4},(_,i)=>[String(i),i+' 人'])]);
 for(const [k,t] of data.deductItems)field($('deduct-fields'),k,t);
 for(const [k,t] of [['expectedDays','應出勤天數'],['expectedHours','應出勤時數（小時）']])field($('schedule-fields'),k,t);
 field($('schedule-fields'),'scheduleChecked','已核對本期排班與約定工時','checkbox');
 for(const [k,t] of [['employerPension','雇主勞退提繳（帳單）'],['employerOccupational','職災保費（帳單）'],['employerOther','補充保費及其他（帳單）']])field($('employer-fields'),k,t);
 field($('review'),'reviewNote','會計核對依據（含例外、薪資項目與其他扣款）','textarea');field($('review'),'reviewChecked','已核對工資、工時、特休、保險與全部例外','checkbox');
 field($('notice-edit'),'employeeNote','員工通知補充（選填）','textarea');
 for(const [k,t,type] of [['annualStart','特休期間起始','date'],['annualEnd','特休期間結束','date'],['annualAllowance','本期核給（小時）'],['annualUsed','截至核對日累計已使用（小時）'],['annualCarry','遞延（小時）'],['annualAdjustment','已確認額外給予（小時）'],['annualSettlement','已折現／其他已結算額度（小時）'],['annualCash','未休工資核對金額（元）'],['annualNote','特休帳本來源／核對日期','textarea'],['annualChecked','已取得完整特休帳本並核對','checkbox']])field($('annual-fields'),k,t,type);
 $('hide-zero').checked=inputs.hideZero===true;$('hide-zero').addEventListener('change',()=>{inputs.hideZero=$('hide-zero').checked;renderNotice(lastSnapshot);});
 const apply=make('button','套用已知保費參考（覆蓋對應金額）');apply.type='button';apply.id='apply-insurance';apply.addEventListener('click',()=>{
  const s=calculate(report,inputs,data.insurance);for(const k of ['labor','employment','health'])if(s.ins[k]!==null){inputs[k]=s.ins[k];$('field-'+k).value=s.ins[k];}
  invalidate('insurance');render();
 });
 function select(name){tab=name;for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===name));for(const p of document.querySelectorAll('[data-page]'))p.hidden=p.dataset.page!==name;render();}
 for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>select(b.dataset.tab));
 for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{filter=b.dataset.filter;for(const item of document.querySelectorAll('[data-filter]'))item.setAttribute('aria-pressed',String(item===b));renderDaily(lastSnapshot);});
 $('open-detail').addEventListener('click',()=>select('attendance'));$('open-notice').addEventListener('click',()=>select('notice'));
 const insuredBasis=s=>s.insuranceDetails;
 const workParts=s=>[['一般正常',s.totals.ordinary/60,'#2379c7'],['一般延時',s.totals.workdayOT/60,'#dfa14b'],['休息日工作',s.totals.restWork/60,'#8464c2'],['假日工作',s.totals.holidayWork/60,'#238f82']];
 function renderDaily(s){
  const filtered=s.rows.filter(r=>filter==='all'||filter==='ot'&&(r.overtimeMinutes>0||r.reference>0)||filter==='leave'&&r.leaveMinutes>0||filter==='review'&&r.reference===null);
  $('filter-count').textContent=filtered.length+' / '+s.rows.length+' 筆';
  const detailCell=r=>{
   const d=make('details',undefined,'row-detail');d.append(make('summary','展開公式／紀錄'));
   for(const t of ['上下班：'+(r.startTime||'—')+' ～ '+(r.endTime||'—')+'；休息 '+h(r.breakMinutes),'一般正常工時：'+(r.dayType==='workday'&&r.valid===true?h(r.workedMinutes-r.overtimeMinutes):'—'),'公式：'+r.formula,'版本：'+(r.revision??'—'),...(r.issues||[]),r.notes?'備註：'+r.notes:''].filter(Boolean))d.append(make('p',t,'muted'));return d;
  };
  const rows=filtered.map(r=>[r.date+' '+r.weekday,r.dayTypeLabel||'—',h(r.workedMinutes),h(r.overtimeMinutes),r.leaveLabel||'—',h(r.leaveMinutes),cash(r.reference),make('span',r.reference===null&&r.status==='已登記'?'需核對':r.status,r.reference===null?'row-warn':''),detailCell(r)]);
  set('daily',rows.length?[table(['日期','日別','實際工作','已登記加班','假別','請假','加給參考','狀態','詳細依據'],rows,'daily-table')]:[make('p','此篩選沒有紀錄','empty')]);
 }
 function renderDetail(s){
  const t=s.totals,i=insuredBasis(s),cost=s.employer;
  set('stats',[
   metric('結算天數',days(report.days)),metric('已登記／未登記',report.recordedDays+' / '+t.missing+' 天'),metric('有效實際出勤',days(t.actualDays)),metric('應出勤（已核對）',days(s.expectedDays)),metric('有效實際工時',h(t.work)),metric('應出勤工時',s.expectedHours===null?'待核對':fmt(s.expectedHours)+' h'),
   metric('一般正常工時',h(t.ordinary)),metric('一般日延時',h(t.workdayOT)),metric('休息日工作',h(t.restWork)),metric('假日工作',h(t.holidayWork)),metric('有效已登記加班',h(t.ot)),metric('待核對日期',days(s.pending)),...Object.entries({workday:'一般工作日',rest:'休息日',holiday:'國定假日／特休出勤',weekly:'例假'}).map(([k,v])=>metric(v+'有效登記',days(s.daysByType[k]||0)))]);
  chart('work-bar',workParts(s),t.work/60);
  set('annual-summary',[metric('結算期特休',h(t.annual)),metric('本期可用總額',s.annualTotal===null?'待核對':fmt(s.annualTotal)+' h'),metric('已核對餘額',s.balance===null?'待核對':fmt(s.balance)+' h')]);
  chart('annual-bar',s.annualComplete?[['累計已用',Number(inputs.annualUsed),'#247cbf'],['已結算',Number(inputs.annualSettlement),'#be984c'],['剩餘',s.balance,'#279c78']]:[],s.annualTotal);
  set('leave-summary',[table(['假別','有效登記日數','有效時數'],Object.entries(s.leaves).map(([k,v])=>[k,days(s.leaveDays[k]),h(v)])),make('p','日數為有該假別之登記日，含部分時數；不等於整日。特休不扣薪。','muted')]);
  renderDaily(s);
  const insuranceYear=data.insurance?.year?data.insurance.year+' 年':'未確認';
  const f=(amount,expression)=>amount===null?'待核對':expression;
  const formulas=[
   ['工資基準',s.mode==='monthly'?'約定月薪':s.mode==='hourly'?'約定時薪':'未選擇薪制',cash(s.wage)],
   ['每小時基準',s.mode==='monthly'?cash(s.wage)+' ÷ 240':'依約定時薪',cash(s.rate)],
   ['當期本薪',s.baseMode==='auto'?'完整曆月月薪沿用約定工資，其他假別扣款另列':'人工核定（扣款前）：'+(inputs.baseReason||'待填'),cash(s.amounts.base)],
   ['已知加給小計',s.pending+' 日期待核對；逐日公式見上表',cash(s.rate===null?null:s.known)],
   ['人工核定加給差額','核定加給 − 已知參考小計',delta(s.amounts.overtime,s.rate===null?null:s.known)],
   ['保險適用版本',insuranceYear+'；一般全月受僱條件需核對','參考'],
   ['勞保／健保級距','依已核對月薪資總額對應一般級距，實際申報另選','勞保 '+cash(i.laborGrade.value)+'／健保 '+cash(i.healthGrade.value)],
   ['員工勞保參考',f(s.ins.labor,fmt(i.laborGrade.value)+' × '+fmt(i.laborRate*100)+'% × 20%'),cash(s.ins.labor)],
   ['員工就保參考',f(s.ins.employment,fmt(i.laborGrade.value)+' × 1% × 20%'),cash(s.ins.employment)],
   ['員工健保參考',f(s.ins.health,fmt(i.healthGrade.value)+' × 5.17% × 30%（每人四捨五入）× (1 + '+i.dependents+')'),cash(s.ins.health)],
   ...[['labor','勞保'],['employment','就保'],['health','健保']].map(([k,label])=>[label+'核定差額',cash(s.amounts[k])+' − '+cash(s.ins[k]),delta(s.amounts[k],s.ins[k])]),
   ['雇主勞保參考',f(cost.labor,fmt(i.laborGrade.value)+' × '+fmt(i.laborRate*100)+'% × 70%'),cash(cost.labor)],
   ['雇主就保參考',f(cost.employment,fmt(i.laborGrade.value)+' × 1% × 70%'),cash(cost.employment)],
   ['雇主健保參考',f(cost.health,fmt(i.healthGrade.value)+' × 5.17% × 60% × 1.56（平均眷口）'),cash(cost.health)],
   ['雇主其他負擔','勞退、職災、補充保費等依實際確認欄位',cost.pension===null||cost.occupational===null||cost.other===null?'待核對':cash(cost.pension+cost.occupational+cost.other)],
   ['人事成本參考','核定應發 − 其他假別扣款 + 雇主負擔（含人工帳單項目）',cash(s.cost)],
   ['特休餘額',s.balance===null?'帳本待核對':fmt(inputs.annualAllowance)+' + '+fmt(inputs.annualCarry)+' + '+fmt(inputs.annualAdjustment)+' − '+fmt(inputs.annualUsed)+' − '+fmt(inputs.annualSettlement)+' h',s.balance===null?'待核對':fmt(s.balance)+' h'],
   ['未休特休折現','須經核對並納入應發項目，不自動重複加入',s.annualComplete?cash(inputs.annualCash):'待核對'],
   ['應發合計',data.payItems.map(([k])=>cash(s.amounts[k])).join(' + '),cash(s.gross)],
   ['應扣合計',data.deductItems.map(([k])=>cash(s.amounts[k])).join(' + '),cash(s.deduction)],
   ['實領',cash(s.gross)+' − '+cash(s.deduction),cash(s.net)]];
  set('calculation',[table(['計算項目','公式／條件與代入數值','結果'],formulas,'formula-table')]);
  $('rule-sources').textContent='勞保局 2026/2027 一般單位保費表：bli.gov.tw/0102606.html；2027 費率與級距：bli.gov.tw/0110324.html；健保署 2026 一般受僱者：nhi.gov.tw/ch/cp-19418-9eefb-2576-1.html；健保雇主公式：nhi.gov.tw/ch/cp-3277-6c895-2588-1.html；勞動法令查詢：laws.mol.gov.tw。2027 健保分級表未取得正式核實版本，人工核對，不沿用 2026。';
 }
 function renderNotice(s){
  if(!s)return;notice=makeNotice(report,inputs,s,data.payItems,data.deductItems,inputs.hideZero===true);
  $('notice-status').textContent=notice.status;$('notice-status').className=notice.confirmed?'status ok':'status warn';
  set('notice-info',[pair('員工姓名',notice.person),pair('結算期間',notice.period),...notice.meta.map(([k,v])=>pair(k,v))]);
  $('notice-net').textContent=notice.net;
  set('notice-gross',notice.gross.map(([k,v])=>pair(k,v)));set('notice-deduct',notice.deduct.map(([k,v])=>pair(k,v)));
  set('notice-gross-total',[pair('合計',notice.grossTotal)]);set('notice-deduct-total',[pair('合計',notice.deductTotal)]);
  set('notice-attendance',notice.attendance.map(([k,v])=>pair(k,v)));set('notice-time',[pair('核定時間',notice.confirmedAt)]);
  $('notice-note').textContent=notice.note;$('notice-note').hidden=!notice.note;$('notice-footer').textContent=notice.footer;
 }
 function render(){
  const s=calculate(report,inputs,data.insurance),t=s.totals,i=insuredBasis(s);lastSnapshot=s;
  const status=s.confirmed?'會計已核定':'草稿 · 尚未核定';
  $('status').textContent=status;$('status').className=s.confirmed?'status ok':'status warn';
  $('review-status').textContent=s.confirmed?'已核定':s.errors.length?s.errors.length+' 項待核對':'可確認核定';$('review-status').className=s.confirmed?'status ok':'status warn';
  set('totals',[metric('應發合計',cash(s.gross),'kpi'),metric('應扣合計',cash(s.deduction),'kpi'),metric('實領薪資',cash(s.net),'kpi accent'),metric('待核對出勤日期',days(s.pending),'kpi warn')]);
  $('field-baseMode').querySelector('option[value=auto]').disabled=!(s.fullMonth&&s.mode==='monthly');$('field-baseMode').value=s.baseMode;
  const base=$('field-base');base.disabled=s.baseMode==='auto';if(base.disabled)base.value=s.amounts.base??'';else if(document.activeElement!==base)base.value=inputs.base??'';
  $('wrap-baseConditionChecked').hidden=s.baseMode!=='auto';$('base-adjust').hidden=s.baseMode!=='manual';$('wrap-leaveSeparateChecked').hidden=s.baseMode!=='manual'||!(s.amounts.leaveDeduct>0);
  set('references',[pair('每小時工資參考',cash(s.rate)),pair(s.mode==='hourly'?'已知正常＋特休工時本薪參考':'完整月本薪參考',cash(s.baseRef)),pair('已知加給參考（非總額）',cash(s.rate===null?null:s.known))]);
  set('gross-compare',[pair('本薪與參考差額',delta(s.amounts.base,s.baseRef)),pair('加給與已知小計差額',delta(s.amounts.overtime,s.rate===null?null:s.known))]);
  $('wrap-laborGradeOther').hidden=inputs.laborGrade!=='other';$('wrap-healthGradeOther').hidden=inputs.healthGrade!=='other';
  const insRows=[pair('勞保建議級距',cash(i.laborSuggested)),pair('健保建議級距',cash(i.healthSuggested)),pair('勞保參考',cash(s.ins.labor)),pair('就保參考',cash(s.ins.employment)),pair('健保參考',cash(s.ins.health))];
  apply.disabled=Object.values(s.ins).every(x=>x===null);set('insurance-refs',[...insRows,apply,make('p','建議非申報；實際級距獨立選擇。核定扣款不會因選項變更自動覆寫。','muted')]);
  set('overview-stats',[pair('結算天數',days(report.days)),pair('有效出勤',days(t.actualDays)),pair('已登記／未登記',report.recordedDays+' / '+t.missing+' 天'),pair('應出勤',days(s.expectedDays)),pair('實際工時',h(t.work)),pair('應出勤工時',s.expectedHours===null?'待核對':fmt(s.expectedHours)+' h'),pair('一般日延時',h(t.workdayOT)),pair('休息日工作',h(t.restWork)),pair('假日工作',h(t.holidayWork)),pair('有薪特休',h(t.annual)),pair('其他請假',h(t.otherLeave)),pair('特休餘額',s.balance===null?'待核對':fmt(s.balance)+' h')]);
  chart('overview-bar',workParts(s),t.work/60);
  set('employer-refs',[pair('勞保',cash(s.employer.labor)),pair('就保',cash(s.employer.employment)),pair('健保',cash(s.employer.health)),pair('勞退',cash(s.employer.pension)),pair('職災及其他',s.employer.occupational===null||s.employer.other===null?'待核對':cash(s.employer.occupational+s.employer.other)),pair('雇主負擔合計',cash(s.employerSum)),pair('人事成本參考',cash(s.cost))]);
  set('errors',s.errors.map(e=>make('li',e)));$('confirm').disabled=s.errors.length!==0||s.confirmed;
  // 大量逐日 DOM 僅在明細分頁渲染；薪資輸入時不重建全年明細。
  if(tab==='attendance')renderDetail(s);
  renderNotice(s);
 }
 $('confirm').addEventListener('click',()=>{const s=calculate(report,inputs,data.insurance);if(!s.errors.length){inputs.confirmed=true;inputs.confirmedAt=new Date().toISOString();render();}});
 const filename=ext=>'WorkPulse-薪資-'+String(report.employeeName).replace(/[\\/:*?"<>|]/g,'_').slice(0,40)+'-'+report.startDate+'-'+report.endDate+'.'+ext;
 function download(blob,ext){const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download=filename(ext);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 $('save').addEventListener('click',()=>{
  // 用首次載入的原始模板，不包含動態 DOM、舊輸入或外部請求。JSON 安全脫逸。
  const doc=new DOMParser().parseFromString(original,'text/html');
  doc.querySelector('#wp-payroll-data').textContent=JSON.stringify({...data,inputs}).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  download(new Blob(['<!doctype html>\n'+doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}),'html');
 });
 $('print').addEventListener('click',()=>{select('notice');window.print();});
 function png(){return new Promise((resolve,reject)=>{try{const canvas=drawNotice(notice);canvas.toBlob(b=>b?resolve(b):reject(Error('無法產生 PNG，請改用 PDF')),'image/png');}catch(e){reject(e);}});}
 function capture(copy){
  $('capture-feedback').textContent='正在本機產生完整通知單…';let promise=png();
  // 在原始使用者點擊事件內呼叫 Clipboard API，瀏覽器不允許時直接提供 PNG 下載。
  if(copy&&navigator.clipboard?.write&&typeof ClipboardItem==='function'){
   try{navigator.clipboard.write([new ClipboardItem({'image/png':promise})]).then(()=>{$('capture-feedback').textContent='已複製通知單圖片。';},()=>promise.then(blob=>{download(blob,'png');$('capture-feedback').textContent='瀏覽器未允許圖片剪貼簿，已改為下載 PNG。';}).catch(e=>{$('capture-feedback').textContent=e.message;}));return;}catch(e){/* 改用同一份圖片下載 */}
  }
  promise.then(blob=>{download(blob,'png');$('capture-feedback').textContent=copy?'此瀏覽器不支援圖片剪貼簿，已改為下載 PNG。':'已產生 PNG 下載。';}).catch(e=>{$('capture-feedback').textContent=e.message;});
 }
 $('notice-png').addEventListener('click',()=>capture(false));$('notice-copy').addEventListener('click',()=>capture(true));
 select(tab);
}

export function createPayrollHtml(report,inputs={}){
 const data=safeJson({version:PAYROLL_HTML_VERSION,report,inputs,insurance:report.isPartialMonth?null:payrollInsuranceRules(report.startDate,report.endDate),payItems:PAY_ITEMS,deductItems:DEDUCT_ITEMS});
 const script=`<script type="application/json" id="wp-payroll-data">${data}</script><script>(${offlinePayrollRuntime.toString()})(${calculatePayrollSnapshot.toString()},${payrollNoticeModel.toString()},${renderPayrollNoticeCanvas.toString()});</script>`;
 return '<!doctype html>\n'+PAYROLL_HTML_TEMPLATE.replace('<!--PAYROLL_RUNTIME-->',()=>script);
}
