import {payrollScheduleReference} from './payroll.js';
import {APP_VERSION} from '../../shared/release.js';
import {zip} from '../../shared/xlsx.js';
import {resolvePayroll,payrollProfiles} from './payroll-automation.js';
import {initPayrollTeam} from './payroll-team.js';
// 單檔離線薪資工作台。純計算與自包含執行器不得依賴網站、網路或瀏覽器持久儲存。
import {payrollInsuranceReferenceRules} from './excel/formulas.js';
import {calculatePayrollSnapshot} from './payroll-html-calculation.js';
import {payrollNoticeModel,renderPayrollNoticeCanvas} from './payroll-notice.js';
import {PAYROLL_HTML_TEMPLATE} from './payroll-html-template.js';
export {calculatePayrollSnapshot} from './payroll-html-calculation.js';

export const PAYROLL_HTML_VERSION=APP_VERSION;
export const PAY_ITEMS=[['base','當期本薪（請假扣款前）'],['overtime','加班／假日加給'],['allowance','固定津貼（非全勤）'],['attendanceBonus','全勤津貼（全勤獎金）'],['bonus','獎金'],['otherGross','其他應發']];
export const DEDUCT_ITEMS=[['labor','勞保'],['employment','就業保險'],['health','健保'],['leaveDeduct','其他假別扣款（不含特休）'],['pension','自提勞退'],['tax','所得稅'],['otherDeduct','其他扣款']];

function safeJson(value){return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));}

// 執行器同時支援初次下載及離線另存。輸入及員工資料皆以 textContent 呈現。
function offlinePayrollRuntime(calculate,makeNotice,drawNotice,resolve,profiles,setup,zipFiles){
 const payload=document.querySelector('#wp-payroll-data');
 const original='<!doctype html>\n'+document.documentElement.outerHTML;
 const data=JSON.parse(payload.textContent),template=document.querySelector('main').cloneNode(true);
 const members=[{report:data.report,inputs:data.inputs},...(data.others||[])];
 const separateEmployment=data.insurance?.year===2027;
 const gradeList=k=>k==='laborGrade'?data.insurance?.labor:k==='employmentGrade'?data.insurance?.employment:(data.insurance?.health??data.insurance?.healthDraft);
 const gradeKeys=separateEmployment?['laborGrade','employmentGrade','healthGrade']:['laborGrade','healthGrade'];
 // 每次新匯出具獨立文件識別碼；工作階段快照只供同一分頁 F5 復原，不使用跨分頁持久儲存。
 const key='WorkPulse:payroll-session:'+data.documentId,identity=JSON.stringify(members.map(m=>[m.report.employeeId,m.report.startDate,m.report.endDate]));
 let restored=false,saveMessage='',savedFingerprint='';
 const fingerprint=()=>JSON.stringify(members.map(m=>m.inputs));
 try{
  const saved=JSON.parse(sessionStorage.getItem(key)||'null');
  if(saved?.identity===identity&&typeof saved.savedAt==='string'&&saved.savedAt>(data.savedAt||'')&&Array.isArray(saved.inputs)&&saved.inputs.length===members.length&&saved.inputs.every(i=>i&&typeof i==='object'&&!Array.isArray(i))){
   members.forEach((m,i)=>{for(const k of Object.keys(m.inputs))delete m.inputs[k];Object.assign(m.inputs,saved.inputs[i]);});
   data.savedAt=saved.savedAt;restored=true;
  }
 }catch{/* file:// 或隱私模式可能禁止工作階段儲存；仍可下載完整 HTML */}
 const snapshot=m=>resolve(m,data.insurance,calculate);
 const noticeFor=m=>makeNotice(m.report,m.inputs,snapshot(m),data.payItems,data.deductItems,m.inputs.hideZero===true);
 // 首次匯出保留已填金額。每回切換人員重建乾淨的表單，舊 DOM 不留事件或輸入值。
 for(const m of members){
  const i=m.inputs;i.mode??='';i.payDate??=m.report.payDate||'';
  i.regularAdditionalMode??=String(i.regularAdditional??'').trim()!==''&&Number(i.regularAdditional)===0?'none':'custom';
  for(const k of ['attendanceBonus','overtime','leaveDeduct','labor','employment','health']){
   if(i[k+'Manual']===undefined&&i[k]!==undefined&&i[k]!==''){
    i[k+'Manual']=true;i[k+'Reason']||='既有輸入，請核對來源';
   }
  }
  const full=calculate(m.report,{...i,mode:'monthly',wage:1},data.insurance).fullMonth;
  if(!i.baseMode)i.baseMode=i.mode==='hourly'||!full||!!m.report.rosterReview||i.base!==undefined&&i.base!==''&&Number(i.base)!==Number(i.wage)?'manual':'auto';
  for(const k of gradeKeys){
   const list=gradeList(k);
   if(i[k]!==undefined&&i[k]!==''&&i[k]!=='other'&&!list?.includes(Number(i[k]))){i[k+'Other']=i[k];i[k]='other';}
  }
 }
 savedFingerprint=fingerprint();
 const isDirty=()=>fingerprint()!==savedFingerprint;
 window.addEventListener('beforeunload',e=>{if(isDirty()){e.preventDefault();e.returnValue='';}});
 function refreshSaveStatus(){
  const message=isDirty()?'尚有未儲存的結算修改':saveMessage||(restored?'已復原本分頁上次儲存的結算':data.savedAt?'已載入儲存版結算':'尚無修改');
  for(const el of document.querySelectorAll('[data-save-status]')){el.textContent=message;el.dataset.dirty=String(isDirty());}
 }
 function mount(member){
 document.querySelector('main').replaceWith(template.cloneNode(true));
 const {report,inputs}=member;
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
 let tab='overview',filter='all',lastSnapshot=null,notice=null,showAllGrades=false;
 const wholeMonth=calculate(report,{...inputs,mode:'monthly',wage:1},data.insurance).fullMonth;
 // 初始舊資料若已有不同本薪，保留人工核定，不無聲覆寫。
 if(!inputs.baseMode)inputs.baseMode=inputs.mode==='hourly'||!wholeMonth||!!report.rosterReview||inputs.base!==undefined&&inputs.base!==''&&Number(inputs.base)!==Number(inputs.wage)?'manual':'auto';
 for(const key of gradeKeys){
  const list=gradeList(key);
  if(inputs[key]!==undefined&&inputs[key]!==''&&inputs[key]!=='other'&&!list?.includes(Number(inputs[key]))){inputs[key+'Other']=inputs[key];inputs[key]='other';}
 }
 const reviewKeys=['reviewAttendance','reviewPay','reviewDeduct'];
 function invalidate(key){inputs.confirmed=false;inputs.confirmedAt='';
  if(!reviewKeys.includes(key)&&key!=='reviewNote'){for(const k of reviewKeys){inputs[k]=false;if($('field-'+k))$('field-'+k).checked=false;}}
  inputs.reviewChecked=reviewKeys.every(k=>inputs[k]===true);
 }
 function resetBasis(){inputs.wageBasisChecked=false;$('field-wageBasisChecked').checked=false;}
 function field(root,key,label,type='number',opts=[]){
  const el=make('label',undefined,type==='checkbox'?'check':type==='textarea'?'field wide-field':'field');el.id='wrap-'+key;el.append(make('span',label));let ctrl;
  if(type==='select'){ctrl=make('select');for(const [v,t] of opts){const opt=make('option',t);opt.value=v;ctrl.append(opt);}}
  else if(type==='textarea'){ctrl=make('textarea');ctrl.maxLength=key==='employeeNote'?2000:4000;}
  else {ctrl=make('input');ctrl.type=type;if(type==='number'){ctrl.min='0';ctrl.max='1000000000';ctrl.step='0.01';}}
  if(type==='checkbox')ctrl.checked=inputs[key]===true;else ctrl.value=inputs[key]??'';
  ctrl.id='field-'+key;ctrl.addEventListener(type==='checkbox'||type==='select'?'change':'input',()=>{
   if(lastSnapshot?.confirmed)return;
   const old=inputs[key],next=type==='checkbox'?ctrl.checked:ctrl.value;
   if(old===next||type!=='checkbox'&&old!=null&&String(old)===next)return;
   inputs[key]=next;
   // 首次加入非零獎金／其他應發，不擅自假定其非工資性；由會計選擇性質。
   if(['bonus','otherGross'].includes(key)&&inputs.regularAdditionalMode==='none'&&Number(old||0)===0&&Number(inputs[key==='bonus'?'otherGross':'bonus']||0)===0&&Number(next)>0){
    inputs.regularAdditionalMode='';$('field-regularAdditionalMode').value='';
   }
   if(key==='mode'){
    if(inputs.mode==='hourly'){inputs.baseMode='manual';}
    else if(inputs.mode==='monthly'&&wholeMonth&&!report.rosterReview&&!old&&!inputs.baseReason&&!inputs.base)inputs.baseMode='auto';
    $('field-baseMode').value=inputs.baseMode;
   }
   if(key==='baseMode'&&inputs.baseMode==='manual'&&(inputs.base===undefined||inputs.base==='')&&lastSnapshot?.baseRef!==null&&(wholeMonth||inputs.mode==='hourly')){inputs.base=lastSnapshot.baseRef;$('field-base').value=inputs.base??'';}
   if(['baseMode','mode','wage'].includes(key)){inputs.baseConditionChecked=false;if($('field-baseConditionChecked'))$('field-baseConditionChecked').checked=false;}
   if(['baseMode','mode','wage','partialBaseReason'].includes(key)){inputs.partialBaseChecked=false;if($('field-partialBaseChecked'))$('field-partialBaseChecked').checked=false;}
   if(['base','baseMode','baseReason','leaveDeduct','mode','wage'].includes(key)){inputs.leaveSeparateChecked=false;if($('field-leaveSeparateChecked'))$('field-leaveSeparateChecked').checked=false;}
   if(['mode','wage','allowance','attendanceTarget','attendanceBonus','regularAdditional','regularAdditionalMode','hourlyRegularRate','bonus','otherGross'].includes(key))resetBasis();
   if(['expectedDays','expectedHours','scheduleMode'].includes(key)){
    inputs.scheduleChecked=inputs.coverageChecked=false;$('field-scheduleChecked').checked=$('field-coverageChecked').checked=false;
    if(key==='scheduleMode'&&next==='auto'&&report.scheduleReference){for(const [k,v] of [['expectedDays',report.scheduleReference.days],['expectedHours',report.scheduleReference.hours]]){inputs[k]=String(v);$('field-'+k).value=inputs[k];}}
   }
   if(key==='attendanceTarget'){inputs.attendancePolicyChecked=false;$('field-attendancePolicyChecked').checked=false;}
   if(key==='leaveHourlyRate'){inputs.leaveRateChecked=false;$('field-leaveRateChecked').checked=false;}
   if(['mode','wage','insuranceWage','laborGrade','employmentGrade','healthGrade','dependents','laborGradeOther','employmentGradeOther','healthGradeOther'].includes(key)){
    inputs.standardInsurance=false;$('field-standardInsurance').checked=false;
   }
   // 暫選級距不寫成實際申報值，直到會計確認；既有選擇不因建議改變而覆蓋。
   if(key==='standardInsurance'&&next===true){
    for(const k of gradeKeys)if(!inputs[k]&&$('field-'+k).value)inputs[k]=$('field-'+k).value;
   }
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
 const scheduleOptions=grades=>[['','請選擇實際級距'],...(grades||[]).map(n=>[String(n),fmt(n)+' 元']),['other','其他級距／人工輸入']];
 function refreshGradeOptions(s){
  const i=s.insuranceDetails;
  for(const [key,suggested,candidates,draft] of [['laborGrade',i.laborSuggested,i.laborCandidates,false],...(separateEmployment?[['employmentGrade',i.employmentSuggested,i.employmentCandidates,false]]:[]),['healthGrade',i.healthSuggested,i.healthCandidates,i.healthProvisional]]){
   const ctrl=$('field-'+key),grades=gradeList(key)||[],actual=inputs[key]??'';
   const visible=showAllGrades||!candidates.length?grades:[...new Set([...candidates,...(grades.includes(Number(actual))?[Number(actual)]:[])])].sort((a,b)=>a-b);
   const choices=scheduleOptions(visible).map(([v,t])=>[v,v&&v!=='other'?t+(Number(v)===suggested?(draft?' · 草案候選':' · 建議級距'):''):t]);
   const signature=JSON.stringify(choices);
   if(ctrl.dataset.options!==signature){ctrl.replaceChildren(...choices.map(([v,t])=>{const opt=make('option',t);opt.value=v;return opt;}));ctrl.dataset.options=signature;}
   ctrl.value=actual!==''?String(actual):suggested!==null&&!draft&&!s.confirmed?String(suggested):'';
   $('hint-'+key).textContent=!grades.length?'本期無已核實的分級表，請人工輸入。':draft?'116 年草案候選，請依正式申報資料選擇；保費人工核定。':actual===''&&suggested!==null&&!s.confirmed?'已暫選建議級距，確認實際申報後勾選下方核對。':actual!==''&&actual!=='other'&&suggested!==null&&Number(actual)!==suggested?'實際選擇與建議不同，請依申報資料核對。':'依實際申報級距選擇，不可任意調低。';
  }
  $('grade-list-toggle').hidden=!gradeList('laborGrade')?.length&&!gradeList('healthGrade')?.length;
  $('grade-list-toggle').textContent=showAllGrades?'只顯示鄰近級距':'顯示完整級距表';
  $('grade-list-toggle').setAttribute('aria-pressed',String(showAllGrades));
  $('field-insuranceWage').placeholder=i.referenceSource==='wage'?'暫以月薪 '+fmt(i.referenceWage)+' 元參考':'請填實際月薪資總額';
  $('insurance-basis-hint').textContent=i.referenceSource==='declared'?'以手動輸入的月薪資總額建議。':i.referenceSource==='wage'?'暫以約定月薪查表，非已核定申報總額；請填實際月薪資總額。':'請先填約定月薪或實際月薪資總額。';
 }
 $('person').textContent=report.employeeName;$('period').textContent=report.startDate+' 至 '+report.endDate;$('version').textContent=data.version;
 field($('basis'),'mode','薪制','select',[['','請選擇'],['monthly','月薪制'],['hourly','時薪制']]);field($('basis'),'wage','約定工資基準（元）');field($('basis'),'payDate','發薪日','date');
 $('wrap-wage').append(Object.assign(make('small',undefined,'source-line'),{id:'minimum-wage-hint'}));
 field($('base-fields'),'baseMode','本薪核定方式','select',[['auto','沿用約定月薪'],['manual','人工核定']]);
 field($('base-fields'),'base','當期本薪（請假扣款前）');field($('base-fields'),'baseConditionChecked','已核對本期受僱條件、原約定月薪適用','checkbox');
 field($('base-fields'),'partialBaseReason','為什麼本期未滿整月仍發完整月薪？','textarea');
 field($('base-fields'),'partialBaseChecked','確認本期雖非完整月份，仍應依約給付整月本薪','checkbox');
 field($('base-adjust'),'baseReason','人工調整原因','textarea');field($('base-adjust'),'leaveSeparateChecked','已確認人工本薪未先扣除下方其他假別扣款','checkbox');
 // 全勤約定額與本期應發並排；同一份獎金輸入只作分類，不再重複發放。
 field($('pay-fields'),'allowance','固定津貼（非全勤）');
 field($('attendance-fields'),'attendanceTarget','每月全勤獎金（沒有填 0）');
 field($('attendance-fields'),'attendanceBonus','本月實發全勤獎金');
 $('wrap-attendanceTarget').append(make('small','公司每月原本約定的全勤金額，不是本月實際發放額。','source-line'));
 field($('attendance-check'),'attendancePolicyChecked','已確認本月全勤發放規則及請假紀錄（依法不得扣的假別不扣）','checkbox');
 field($('bonus-fields'),'bonus','本期獎金');field($('bonus-fields'),'otherGross','其他應發');
 field($('wage-basis'),'regularAdditionalMode','上述獎金／其他應發的工資性質','select',[['','請選擇工資性質'],['none','全部不列入正常工時工資'],['all','全部列入正常工時工資'],['custom','部分列入（自填其中金額）']]);
 field($('wage-basis'),'regularAdditional','其中屬正常工時工資金額（不另發放）');
 field($('wage-basis'),'hourlyRegularRate','含津貼每小時正常工資（時薪且有額外給付時填）');
 field($('wage-check'),'wageBasisChecked','已確認用來計算加班費的工資金額（含本薪、全勤及工資性津貼）','checkbox');
 field($('pay-fields'),'overtime','加班／假日加給');
 field($('insurance'),'insuranceWage','實際月薪資總額（供級距建議）');
 $('wrap-insuranceWage').append(Object.assign(make('small',undefined,'source-line'),{id:'insurance-basis-hint'}));
 $('grade-list-toggle').onclick=()=>{showAllGrades=!showAllGrades;refreshGradeOptions(lastSnapshot);};
 field($('insurance'),'laborGrade','勞保實際投保級距','select',scheduleOptions(gradeList('laborGrade')));
 $('wrap-laborGrade').append(Object.assign(make('small',undefined,'source-line'),{id:'hint-laborGrade'}));
 field($('insurance'),'laborGradeOther','自填勞保級距（人工核對）');
 if(separateEmployment){
  field($('insurance'),'employmentGrade','就保實際投保級距（2027 獨立）','select',scheduleOptions(gradeList('employmentGrade')));
  $('wrap-employmentGrade').append(Object.assign(make('small',undefined,'source-line'),{id:'hint-employmentGrade'}));
  field($('insurance'),'employmentGradeOther','自填就保級距（人工核對）');
 }
 field($('insurance'),'healthGrade','健保實際投保級距','select',scheduleOptions(gradeList('healthGrade')));
 $('wrap-healthGrade').append(Object.assign(make('small',undefined,'source-line'),{id:'hint-healthGrade'}));
 field($('insurance'),'healthGradeOther','自填健保級距（人工核對）');
 field($('insurance'),'dependents','健保計費眷口數','select',[['','請選擇'],...Array.from({length:4},(_,i)=>[String(i),i+' 人'])]);
 field($('insurance'),'standardInsurance','已確認實際申報級距、眷口及一般全月計費條件（非完整月或特殊身分不自動計費）','checkbox');
 for(const [k,t] of data.deductItems)field($('deduct-fields'),k,t);
 if(report.scheduleReference)field($('schedule-fields'),'scheduleMode','班表計算方式','select',[['auto','一般週休二日 · 自動帶入'],['manual','特殊排班 · 手動調整']]);
 for(const [k,t] of [['expectedDays','應出勤天數'],['expectedHours','應出勤時數（小時）']])field($('schedule-fields'),k,t);
 field($('schedule-fields'),'scheduleChecked','本期確實採用上述天數及工時（已核對實際班表）','checkbox');
 for(const [k,t] of [['employerPension','雇主勞退提繳（帳單）'],['employerOccupational','職災保費（帳單）'],['employerOther','補充保費及其他（帳單）']])field($('employer-fields'),k,t);
 if(report.rows.some(r=>r.workedMinutes>720))field($('review'),'longWorkReviewed','已核對超過 12 小時的實際工時及其人工核算結果','checkbox');
 field($('review'),'reviewNote','會計核對依據（含例外、薪資項目與其他扣款）','textarea');field($('review'),'reviewAttendance','出勤、工時、休息與特休均已核對','checkbox');
 field($('review'),'reviewPay','應發、全勤、加班與工資基準均已核對','checkbox');
 field($('review'),'reviewDeduct','保險、扣款及實領均已核對','checkbox');
 field($('notice-edit'),'employeeNote','員工通知補充（選填）','textarea');
 for(const [k,t,type] of [['annualStart','特休期間起始','date'],['annualEnd','特休期間結束','date'],['annualAllowance','本期核給（小時）'],['annualUsed','截至核對日累計已使用（小時）'],['annualCarry','遞延（小時）'],['annualAdjustment','已確認額外給予（小時）'],['annualSettlement','已折現／其他已結算額度（小時）'],['annualCash','未休工資核對金額（元）'],['annualNote','特休帳本來源／核對日期','textarea'],['annualChecked','已取得完整特休帳本並核對','checkbox']])field($('annual-fields'),k,t,type);
 $('hide-zero').checked=inputs.hideZero===true;$('hide-zero').addEventListener('change',()=>{inputs.hideZero=$('hide-zero').checked;renderNotice(lastSnapshot);refreshSaveStatus();});
 // 完整的出勤及已核對的計費條件才能自動帶入。核定例外逐項記錄。
 if(report.rosterReview)field($('check-fields'),'rosterChecked',report.rosterReview+'，已核對本期結算範圍','checkbox');
 field($('check-fields'),'coverageChecked','已確認尚未登記的日期沒有漏填工時或請假','checkbox');
 field($('leave-fields'),'leaveHourlyRate','本期該假別每小時扣款（元）');
 field($('leave-fields'),'leaveRateChecked','已核對該假別扣款條件及時數','checkbox');
 const locks=['attendanceBonus','overtime','labor','employment','health','leaveDeduct'];
 // 固定資料只有從會計設定檔帶入的欄位才上鎖。首次填寫仍可直接輸入。
 const fixed=inputs.fixedReference||{},fixedKeys=['mode','wage','allowance','attendanceTarget'].filter(k=>fixed[k]!=null&&fixed[k]!=='');
 const fixedButton=make('button'),fixedHint=make('small',undefined,'source-line');
 if(fixedKeys.length){
  $('basis').append(fixedButton,fixedHint);
  field($('basis'),'fixedReason','固定設定調整原因','textarea');
  fixedButton.onclick=()=>{
   if(lastSnapshot?.confirmed)return;
   inputs.fixedManual=inputs.fixedManual!==true;
   if(!inputs.fixedManual){
    for(const k of fixedKeys){inputs[k]=fixed[k];$('field-'+k).value=fixed[k];}
    inputs.fixedReason=$('field-fixedReason').value='';
    if(inputs.mode==='hourly')inputs.baseMode=$('field-baseMode').value='manual';
   }
   inputs.baseConditionChecked=$('field-baseConditionChecked').checked=false;inputs.partialBaseChecked=$('field-partialBaseChecked').checked=false;
   inputs.leaveSeparateChecked=$('field-leaveSeparateChecked').checked=false;
   resetBasis();inputs.attendancePolicyChecked=$('field-attendancePolicyChecked').checked=false;inputs.standardInsurance=$('field-standardInsurance').checked=false;invalidate('fixed');render();
  };
 }
 const unlocks=new Map();
 for(const k of locks){
  const el=$('field-'+k),wrap=$('wrap-'+k),group=make('div',undefined,'money-lock'),btn=make('button'),hint=make('small',undefined,'source-line');
  const label=wrap.firstElementChild.textContent;btn.type='button';btn.setAttribute('aria-label',label+'：解鎖調整或還原自動計算');
  // 按鈕置於 label 外，避免瀏覽器把解鎖視為輸入欄位點擊。
  const outer=make('div',undefined,'field');outer.id='wrap-'+k;wrap.replaceWith(outer);
  const title=make('label',label);title.htmlFor=el.id;group.append(el,btn);outer.append(title,group,hint);
  const reason=field(outer,k+'Reason','人工調整原因','textarea');reason.parentElement.style.gridColumn='1/-1';
  btn.onclick=()=>{
   if(lastSnapshot?.confirmed)return;
   const manual=inputs[k+'Manual']!==true;
   inputs[k+'Manual']=manual;
   if(manual){inputs[k]=lastSnapshot.amounts[k]??'';el.value=inputs[k];}
   else{delete inputs[k];delete inputs[k+'Reason'];reason.value='';}
   if(k==='attendanceBonus')resetBasis();invalidate(k);render();if(manual)el.focus();
  };
  unlocks.set(k,{btn,hint,reason,el,outer});
 }
 function refreshLocks(s){
  if(fixedKeys.length){
   const manual=inputs.fixedManual===true;
   fixedButton.textContent=manual?'還原匯入設定':'解鎖匯入設定';
   $('wrap-fixedReason').hidden=!manual;
   for(const k of fixedKeys)$('field-'+k).disabled=!manual;
   fixedHint.textContent='匯入原值 · '+fixedKeys.map(k=>k==='mode'?(fixed.mode==='monthly'?'月薪制':'時薪制'):(k==='wage'?'工資 ':'津貼 ')+cash(fixed[k])+(manual?'（差額 '+delta(inputs[k]===''?null:inputs[k],fixed[k])+'）':'')).join('、');
  }
  for(const [k,{btn,hint,reason,el,outer}] of unlocks){
   const manual=inputs[k+'Manual']===true;
   el.disabled=!manual;btn.disabled=s.confirmed;btn.textContent=manual?'還原自動':'解鎖';
   outer.dataset.source=manual?'override':s.ref[k]===null?'missing':'auto';btn.setAttribute('aria-pressed',String(manual));
   reason.parentElement.hidden=!manual;hint.hidden=false;
   if(!manual){el.value=s.ref[k]??'';el.placeholder='待核對';}
   hint.textContent=manual?'人工覆寫 · 原計算 '+cash(s.ref[k])+' · 差額 '+delta(s.amounts[k],s.ref[k]):s.ref[k]!==null?'自動計算 · 已帶入':k==='attendanceBonus'?'尚未能自動算出全勤：確認完整月、出勤及請假；例外才解鎖填寫。':k==='overtime'?(s.totals.review?'出勤有異常 · 查看逐日明細':s.missingToReview&&!inputs.coverageChecked?'尚待確認未登記日期':'先完成工資基準與出勤核對'):k==='leaveDeduct'?'先核對出勤與請假條件':'依實際級距及投保條件帶入；特殊情況請解鎖';
   if(k==='attendanceBonus'&&s.attendanceFloor!==null)hint.textContent+=' · 最低應發參考 '+cash(s.attendanceFloor);
  }
 }
 const zero=make('button','確認空白金額本期皆不適用，填 0');zero.type='button';
 zero.onclick=()=>{
  if(lastSnapshot?.confirmed)return;
  let changed=false,basisChanged=false;
  for(const k of ['allowance','attendanceTarget','regularAdditional','bonus','otherGross','pension','tax','otherDeduct'])if(inputs[k]==null||inputs[k]===''){inputs[k]='0';$('field-'+k).value='0';changed=true;if(['allowance','attendanceTarget','regularAdditional','bonus','otherGross'].includes(k))basisChanged=true;}
  if(!changed)return;
  if(basisChanged)resetBasis();invalidate('zero');render();
 };
 $('review').prepend(zero);
 const progress=setup({members,member,data,mount,profiles,snapshot,table,make,cash,download,draw:drawNotice,noticeFor,zip:zipFiles});
 function select(name){tab=name;for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===name));for(const p of document.querySelectorAll('[data-page]'))p.hidden=p.dataset.page!==name;render();}
 for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>select(b.dataset.tab));
 for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{filter=b.dataset.filter;for(const item of document.querySelectorAll('[data-filter]'))item.setAttribute('aria-pressed',String(item===b));renderDaily(lastSnapshot);});
 $('open-detail').addEventListener('click',()=>select('attendance'));$('open-notice').addEventListener('click',()=>select('notice'));
 const insuredBasis=s=>s.insuranceDetails;
 const workParts=s=>[['一般正常',s.totals.ordinary/60,'#2379c7'],['一般延時',s.totals.workdayOT/60,'#dfa14b'],['休息日工作',s.totals.restWork/60,'#8464c2'],['假日工作',s.totals.holidayWork/60,'#238f82']];
 function renderDaily(s){
  const filtered=s.rows.filter(r=>filter==='all'||filter==='ot'&&(r.overtimeMinutes>0||r.reference>0)||filter==='leave'&&r.leaveMinutes>0||filter==='review'&&r.reference===null&&!r.scheduledOff);
  $('filter-count').textContent=filtered.length+' / '+s.rows.length+' 筆';
  const detailCell=r=>{
   const d=make('details',undefined,'row-detail');d.append(make('summary','展開公式／紀錄'));
   for(const t of ['上下班：'+(r.startTime||'—')+' ～ '+(r.endTime||'—')+'；休息 '+h(r.breakMinutes),'一般正常工時：'+(r.dayType==='workday'&&r.valid===true?h(r.workedMinutes-r.overtimeMinutes):'—'),'公式：'+r.formula,'版本：'+(r.revision??'—'),...(r.issues||[]),r.dayType==='workday'&&r.startTime&&r.startTime<'08:30'?'提早工作：核對實際勞務／待命與單純早到，舊紀錄不自動扣除。':'',r.notes?'備註：'+r.notes:''].filter(Boolean))d.append(make('p',t,'muted'));return d;
  };
  const rows=filtered.map(r=>[r.date+' '+r.weekday,r.dayTypeLabel||'—',h(r.workedMinutes),h(r.overtimeMinutes),r.leaveLabel||'—',h(r.leaveMinutes),cash(r.reference),make('span',r.scheduledOff?'班表休息（未登記）':r.reference===null&&r.status==='已登記'?'需核對':r.status,r.reference===null&&!r.scheduledOff?'row-warn':''),detailCell(r)]);
  set('daily',rows.length?[table(['日期','日別','實際工作','已登記加班','假別','請假','加給參考','狀態','詳細依據'],rows,'daily-table')]:[make('p','此篩選沒有紀錄','empty')]);
 }
 function renderDetail(s){
  const t=s.totals,i=insuredBasis(s),cost=s.employer;
  set('stats',[
   metric('結算天數',days(report.days)),metric('已登記／未登記',report.recordedDays+' / '+t.missing+' 天'),metric('已記錄實際出勤',days(t.recordedDays)),metric('已記錄實際工時',h(t.recordedWork)),metric('有效實際出勤（可自動計算）',days(t.actualDays)),metric('應出勤（已核對）',days(s.expectedDays)),metric('有效實際工時',h(t.work)),metric('應出勤工時',s.expectedHours===null?'待核對':fmt(s.expectedHours)+' h'),
   metric('一般正常工時',h(t.ordinary)),metric('一般日延時',h(t.workdayOT)),metric('休息日工作',h(t.restWork)),metric('假日工作',h(t.holidayWork)),metric('有效已登記加班',h(t.ot)),metric('待核對日期',days(s.pendingReview)),...Object.entries({workday:'一般工作日',rest:'休息日',holiday:'國定假日／特休出勤',weekly:'例假'}).map(([k,v])=>metric(v+'有效登記',days(s.daysByType[k]||0)))]);
  chart('work-bar',workParts(s),t.work/60);
  set('annual-summary',[metric('結算期特休',h(t.annual)),metric('本期可用總額',s.annualTotal===null?'待核對':fmt(s.annualTotal)+' h'),metric('已核對餘額',s.balance===null?'待核對':fmt(s.balance)+' h')]);
  chart('annual-bar',s.annualComplete?[['累計已用',Number(inputs.annualUsed),'#247cbf'],['已結算',Number(inputs.annualSettlement),'#be984c'],['剩餘',s.balance,'#279c78']]:[],s.annualTotal);
  set('leave-summary',[table(['假別','有效登記日數','有效時數'],Object.entries(s.leaves).map(([k,v])=>[k,days(s.leaveDays[k]),h(v)])),make('p','日數為有該假別之登記日，含部分時數；不等於整日。特休不扣薪。','muted')]);
  renderDaily(s);
  const insuranceYear=data.insurance?.year?data.insurance.year+' 年':'未確認';
  const f=(amount,expression)=>amount===null?'待核對':expression;
  const formulas=[
   ['工資基準',s.mode==='monthly'?'約定月薪':s.mode==='hourly'?'約定時薪':'未選擇薪制',cash(s.wage)],
   ['每小時基準',s.mode==='monthly'?'（約定月薪 + 固定津貼 + 約定全勤（或較高實發） + 其他正常工資）÷ 240':'已核對正常工資時薪',cash(s.rate)],
   ['當期本薪',s.baseMode==='auto'?(s.fullMonth?'完整曆月沿用約定月薪':'非完整月全額給付確認：'+(inputs.partialBaseReason||'待填'))+'，其他假別扣款另列':'人工核定（扣款前）：'+(inputs.baseReason||'待填'),cash(s.amounts.base)],
   ['已知加給小計',s.pendingReview+' 日期待核對；逐日公式見上表',cash(s.rate===null?null:s.known)],
   ['人工核定加給差額','核定加給 − 已知參考小計',delta(s.amounts.overtime,s.rate===null?null:s.known)],
   ['保險適用版本',insuranceYear+'；一般全月受僱條件需核對','參考'],
   ['勞保／就保／健保級距','依已核對月薪資總額對應一般級距，實際申報另選','勞保 '+cash(i.laborGrade.value)+'／就保 '+cash(i.employmentGrade.value)+'／健保 '+cash(i.healthGrade.value)],
   ['員工勞保參考',f(s.ins.labor,fmt(i.laborGrade.value)+' × '+fmt(i.laborRate*100)+'% × 20%'),cash(s.ins.labor)],
   ['員工就保參考',f(s.ins.employment,fmt(i.employmentGrade.value)+' × 1% × 20%'),cash(s.ins.employment)],
   ['員工健保參考',f(s.ins.health,fmt(i.healthGrade.value)+' × 5.17% × 30%（每人四捨五入）× (1 + '+i.dependents+')'),cash(s.ins.health)],
   ...[['labor','勞保'],['employment','就保'],['health','健保']].map(([k,label])=>[label+'核定差額',cash(s.amounts[k])+' − '+cash(s.ins[k]),delta(s.amounts[k],s.ins[k])]),
   ['雇主勞保參考',f(cost.labor,fmt(i.laborGrade.value)+' × '+fmt(i.laborRate*100)+'% × 70%'),cash(cost.labor)],
   ['雇主就保參考',f(cost.employment,fmt(i.employmentGrade.value)+' × 1% × 70%'),cash(cost.employment)],
   ['雇主健保參考',f(cost.health,fmt(i.healthGrade.value)+' × 5.17% × 60% × 1.56（平均眷口）'),cash(cost.health)],
   ['雇主其他負擔','勞退、職災、補充保費等依實際確認欄位',cost.pension===null||cost.occupational===null||cost.other===null?'待核對':cash(cost.pension+cost.occupational+cost.other)],
   ['人事成本參考','核定應發 − 其他假別扣款 + 雇主負擔（含人工帳單項目）',cash(s.cost)],
   ['特休餘額',s.balance===null?'帳本待核對':fmt(inputs.annualAllowance)+' + '+fmt(inputs.annualCarry)+' + '+fmt(inputs.annualAdjustment)+' − '+fmt(inputs.annualUsed)+' − '+fmt(inputs.annualSettlement)+' h',s.balance===null?'待核對':fmt(s.balance)+' h'],
   ['未休特休折現','須經核對並納入應發項目，不自動重複加入',s.annualComplete?cash(inputs.annualCash):'待核對'],
   ['應發合計',data.payItems.map(([k])=>cash(s.amounts[k])).join(' + '),cash(s.gross)],
   ['應扣合計',data.deductItems.map(([k])=>cash(s.amounts[k])).join(' + '),cash(s.deduction)],
   ['實領',cash(s.gross)+' − '+cash(s.deduction),cash(s.net)]];
  set('calculation',[table(['計算項目','公式／條件與代入數值','結果'],formulas,'formula-table')]);
  $('rule-sources').textContent='勞保局 2026/2027 一般單位保費表：bli.gov.tw/0102606.html；2027 費率與級距：bli.gov.tw/0110324.html；健保署 2026 一般受僱者：nhi.gov.tw/ch/cp-19418-9eefb-2576-1.html；健保雇主公式：nhi.gov.tw/ch/cp-3277-6c895-2588-1.html；勞動法令查詢：laws.mol.gov.tw；全勤：勞工請假規則第 9 條、性別平等工作法第 21 條、勞動部全勤問答（mol.gov.tw/1607/28162/28166/28180/86983/87103）。2027 正式健保分級表：nhi.gov.tw/ch/cp-20818-66daa-2569-1.html；就保獨立分級表：bli.gov.tw/Files/26857；最低工資及勞動新制：mol.gov.tw/1607/1632/1633/102791/；勞退級距：bli.gov.tw/Files/26719（雇主提繳不列員工扣款）。所得稅：dot.gov.tw/singlehtml/ch_313?cntId=e0b58bf8365b46069b38672f16e99d41；依發薪日及實際資格人工核定。';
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
 function renderGuidance(s){
  const nodes=s.confirmed?[]:s.guidance.map(item=>{
   const button=make('button',undefined,'guidance-item');button.type='button';button.dataset.level=item.level;
   button.append(make('strong',item.title),make('span',item.detail),make('span','前往處理 →','guidance-link'));
   button.onclick=()=>{
    const pulse=el=>{if(!el)return;const target=el.closest('.field,.check')||el;
     document.querySelectorAll('.guidance-focus').forEach(n=>n.classList.remove('guidance-focus'));
     target.classList.remove('guidance-focus');void target.offsetWidth;target.classList.add('guidance-focus');
     target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
     if(!el.disabled)el.focus?.({preventScroll:true});
     target.addEventListener('animationend',()=>target.classList.remove('guidance-focus'),{once:true});
    };
    if(item.target==='attendance'){select('attendance');filter='review';document.querySelector('[data-filter=review]').click();pulse($('daily'));return;}
    const target=$(item.target),section=target?.closest('#drawer section');
    const panel=document.querySelector('[data-panel="'+(section?.id||item.target)+'"]');
    if(panel){panel.click();pulse(section?target:$(item.target));return;}
    if(target){select('overview');pulse(target);}
   };
   return button;
  });
  $('guidance').hidden=!nodes.length;set('guidance-items',nodes);
 }
 function render(){
  const s=snapshot(member),t=s.totals,i=insuredBasis(s);lastSnapshot=s;
  const status=s.confirmed?'會計已核定':'草稿 · 尚未核定';
  $('status').textContent=status;$('status').className=s.confirmed?'status ok':'status warn';
  $('review-status').textContent=s.confirmed?'已核定':s.errors.length?s.errors.length+' 項待核對':'可確認核定';$('review-status').className=s.confirmed?'status ok':'status warn';
  set('totals',[metric('應發合計',cash(s.gross),'kpi'),metric('應扣合計',cash(s.deduction),'kpi'),metric('實領薪資',cash(s.net),'kpi accent'),metric('待核對出勤日期',days(s.pendingReview),'kpi warn')]);
  $('field-baseMode').querySelector('option[value=auto]').disabled=!(s.mode==='monthly'&&!String(report.rosterReview||'').includes('期中到職'));$('field-baseMode').value=s.baseMode;
  const base=$('field-base');base.disabled=s.baseMode==='auto';if(base.disabled){base.value=s.amounts.base??'';base.placeholder=s.autoEligible&&s.amounts.base===null?'預計 '+fmt(s.wage)+' 元，待確認':'';}else{base.placeholder='';if(document.activeElement!==base)base.value=inputs.base??'';}
  $('wrap-baseConditionChecked').hidden=s.baseMode!=='auto';$('wrap-partialBaseChecked').hidden=$('wrap-partialBaseReason').hidden=s.baseMode!=='auto'||s.fullMonth;$('base-adjust').hidden=s.baseMode!=='manual';$('wrap-leaveSeparateChecked').hidden=s.baseMode!=='manual'||!(s.amounts.leaveDeduct>0);
  set('references',[pair('每小時工資參考',cash(s.rate)),pair(s.mode==='hourly'?'已知正常＋特休工時本薪參考':'約定月薪參考',cash(s.baseRef)),pair('已知加給參考（非總額）',cash(s.rate===null?null:s.known))]);
  set('gross-compare',[pair('本薪與參考差額',delta(s.amounts.base,s.baseRef)),pair('加給與已知小計差額',delta(s.amounts.overtime,s.rate===null?null:s.known))]);
  refreshGradeOptions(s);
  $('minimum-wage-hint').classList.toggle('minimum-wage-warning',!!s.minimumWarning);
  $('minimum-wage-hint').textContent=s.minimumWarning||(data.insurance?.minimumMonthly?data.insurance.year+' 年最低工資：月薪 '+fmt(data.insurance.minimumMonthly)+' 元／時薪 '+fmt(data.insurance.minimumHourly)+' 元（正常工時；特殊情況另核）':'跨年或未支援年度，請依實際適用法規核對。');
  if(separateEmployment)$('wrap-employmentGradeOther').hidden=inputs.employmentGrade!=='other';
  $('wrap-laborGradeOther').hidden=inputs.laborGrade!=='other';$('wrap-healthGradeOther').hidden=inputs.healthGrade!=='other';
  const insRows=[pair('勞保建議級距',cash(i.laborSuggested)),pair(i.healthProvisional?'健保草案候選':'健保建議級距',cash(i.healthSuggested)),pair('勞保參考',cash(s.ins.labor)),pair('就保參考',cash(s.ins.employment)),pair('健保參考',cash(s.ins.health))];
  set('insurance-refs',[...insRows,make('p','候選僅供查表，實際級距依申報資料；正式級距及一般全月條件確認後才自動試算保費。非完整月、跨年或草案依帳單核定。','muted')]);
  set('insurance-summary',[pair('實際勞保級距',cash(i.laborGrade.value)),...(separateEmployment?[pair('實際就保級距',cash(i.employmentGrade.value))]:[]),pair('實際健保級距',cash(i.healthGrade.value)),pair('人事成本參考',cash(s.cost))]);
  refreshLocks(s);progress(s);renderGuidance(s);
  const autoSchedule=inputs.scheduleMode==='auto'&&!!report.scheduleReference;
  for(const k of ['expectedDays','expectedHours']){$('field-'+k).disabled=autoSchedule;$('wrap-'+k).dataset.source=autoSchedule?'auto':'manual';}
  $('schedule-hint').textContent=autoSchedule?'依週一至週五、每日 8 小時及政府行事曆試算：'+report.scheduleReference.days+' 天／'+report.scheduleReference.hours+' 小時。請確認公司實際班表；特殊情況切換手動調整。':'請依公司實際班表填入，沒有適用的行事曆或特殊排班時不猜測。';
  $('wrap-regularAdditional').hidden=inputs.regularAdditionalMode!=='custom';
  $('classification-summary').textContent='列入正常工時工資：'+cash(s.regularAdditional)+'（僅供加班基準，不另計應發）';
  $('wrap-standardInsurance').firstElementChild.textContent=s.fullMonth?'已確認實際申報級距、眷口及一般全月計費條件（特殊身分依帳單人工核定）':'已核對實際申報級距及眷口（本期非完整月，保費依帳單人工核定）';
  $('wrap-hourlyRegularRate').hidden=s.mode!=='hourly';
  $('wrap-attendancePolicyChecked').hidden=!(Number(inputs.attendanceTarget)>0);
  // 色彩與文字雙重標記；未輸入與零分開，已核定一律禁止更動結算欄位。
  for(const k of ['base','mode','wage','allowance','attendanceTarget','regularAdditional','bonus','otherGross','pension','tax','otherDeduct']){
   const el=$('field-'+k),wrap=$('wrap-'+k);
   const source=k==='base'&&s.baseMode==='auto'?(s.amounts.base===null?'missing':'auto'):fixedKeys.includes(k)?(inputs.fixedManual?'override':'imported'):el.value===''?'missing':'manual';
   wrap.dataset.source=source;
  }
  if(s.confirmed)for(const el of document.querySelectorAll('[id^=field-]'))el.disabled=true;
  zero.disabled=s.confirmed;if(fixedKeys.length)fixedButton.disabled=s.confirmed;
  $('revoke').hidden=!s.confirmed;$('approval-net').textContent=cash(s.net);
  $('approval-state').textContent=s.confirmed?'已核定・結算已鎖定':s.errors.length?'尚有 '+s.errors.length+' 項待核對':'核對完成，可以核定';
  $('jump-approval').textContent=s.confirmed?'查看核定結果':'前往確認核定';
  $('confirm').textContent=s.confirmed?'已完成核定':'確認核定薪資';
  refreshSaveStatus();
  set('overview-stats',[pair('有效出勤',days(t.actualDays)),pair('實際工時',h(t.work)),pair('已登記加班',h(t.ot)),pair('有薪特休',h(t.annual))]);
  set('employer-refs',[pair('勞保',cash(s.employer.labor)),pair('就保',cash(s.employer.employment)),pair('健保',cash(s.employer.health)),pair('勞退',cash(s.employer.pension)),pair('職災及其他',s.employer.occupational===null||s.employer.other===null?'待核對':cash(s.employer.occupational+s.employer.other)),pair('雇主負擔合計',cash(s.employerSum)),pair('人事成本參考',cash(s.cost))]);
  set('errors',s.errors.map(e=>{const li=make('li',e);li.dataset.level=/低於|大於應發|不可超過|不得扣特休|餘額為負/.test(e)?'error':'pending';return li;}));$('confirm').disabled=s.errors.length!==0||s.confirmed;
  // 大量逐日 DOM 僅在明細分頁渲染；薪資輸入時不重建全年明細。
  if(tab==='attendance')renderDetail(s);
  renderNotice(s);
 }
 $('jump-approval').onclick=()=>$('approval').scrollIntoView({block:'start',behavior:'smooth'});
 $('revoke').onclick=()=>{if(!lastSnapshot?.confirmed)return;invalidate('revoke');mount(member);document.getElementById('approval').scrollIntoView({block:'start'});};
 $('confirm').addEventListener('click',()=>{const s=snapshot(member);if(!s.errors.length){inputs.confirmed=true;inputs.confirmedAt=new Date().toISOString();render();}});
 const filename=ext=>'WorkPulse-薪資-'+String(report.employeeName).replace(/[\\/:*?"<>|]/g,'_').slice(0,40)+'-'+report.startDate+'-'+report.endDate+'.'+ext;
 function download(blob,ext,custom){const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download=custom||filename(ext);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function saveBatch(){
  // 只有明確按下儲存才寫入工作階段；完整 HTML 是跨關閉、裝置的唯一可靠存檔。
  data.savedAt=new Date().toISOString();
  let cached=false;
  try{
   const saved=JSON.stringify({identity,savedAt:data.savedAt,inputs:members.map(m=>m.inputs)});
   sessionStorage.setItem(key,saved);cached=sessionStorage.getItem(key)===saved;
  }catch{/* 部分瀏覽器禁止 file:// 儲存 */}
  const doc=new DOMParser().parseFromString(original,'text/html');
  doc.querySelector('#wp-payroll-data').textContent=JSON.stringify(data).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  download(new Blob(['<!doctype html>\n'+doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}),'html',members.length>1?'WorkPulse-整批薪資-'+report.startDate+'-已儲存.html':undefined);
  if(cached)savedFingerprint=fingerprint();
  saveMessage=cached?'本分頁已儲存，可 F5 復原；已發起完整 HTML 下載，請妥善保管。':'瀏覽器不允許本分頁復原；已發起 HTML 下載，請確認下載完成並開啟新版。';
  if(!cached){for(const el of document.querySelectorAll('[data-save-status]')){el.textContent=saveMessage;el.dataset.dirty='true';}}
  else refreshSaveStatus();
 }
 $('save').onclick=saveBatch;$('team-save').onclick=saveBatch;
 $('print').addEventListener('click',()=>{select('notice');window.print();});
 select(tab);
 }
 mount(members[0]);
 if(members.length>1)document.getElementById('team-open').click();
}

export function createPayrollHtml(report,inputs={},others=[]){
 const documentId=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 const withSchedule=r=>({...r,scheduleReference:payrollScheduleReference(r)});
 const draftDefaults=(r,value)=>({allowance:'0',regularAdditional:'0',bonus:'0',otherGross:'0',otherDeduct:'0',...(r.scheduleReference&&value.expectedDays==null&&value.expectedHours==null?{scheduleMode:'auto',expectedDays:String(r.scheduleReference.days),expectedHours:String(r.scheduleReference.hours)}:{}),...value});
 report=withSchedule(report);
 const data=safeJson({documentId,version:PAYROLL_HTML_VERSION,report,inputs:draftDefaults(report,inputs),others:others.map(m=>{const r=withSchedule(m.report);return {report:r,inputs:draftDefaults(r,m.inputs)};}),insurance:payrollInsuranceReferenceRules(report.startDate,report.endDate),payItems:PAY_ITEMS,deductItems:DEDUCT_ITEMS});
 const script=`<script type="application/json" id="wp-payroll-data">${data}</script><script>(${offlinePayrollRuntime.toString()})(${calculatePayrollSnapshot.toString()},${payrollNoticeModel.toString()},${renderPayrollNoticeCanvas.toString()},${resolvePayroll.toString()},${payrollProfiles.toString()},${initPayrollTeam.toString()},${zip.toString()});</script>`;
 return '<!doctype html>\n'+PAYROLL_HTML_TEMPLATE.replace('<!--PAYROLL_RUNTIME-->',()=>script);
}

// 批次與單人完全共用離線計算及畫面，拒絕重複身分或混合結算期間。
export function createBatchPayrollHtml(reports){
 if(!Array.isArray(reports)||!reports.length)throw Error('沒有可結算人員');
 const ids=new Set(),first=reports[0];
 for(const r of reports){
  if(!r.employeeId||ids.has(r.employeeId)||r.startDate!==first.startDate||r.endDate!==first.endDate||r.payDate!==first.payDate||r.isPartialMonth!==first.isPartialMonth)throw Error('人員重複或結算期間不一致');
  ids.add(r.employeeId);
 }
 return createPayrollHtml(first,{},reports.slice(1).map(report=>({report,inputs:{}})));
}
