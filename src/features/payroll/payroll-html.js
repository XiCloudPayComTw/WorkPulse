// 單檔離線薪資工作台。純計算與自包含執行器不得依賴網站、網路或瀏覽器持久儲存。
import {payrollInsuranceRules} from './excel/formulas.js';

export const PAYROLL_HTML_VERSION='2026-12-17 / v0.39.3';
export const PAY_ITEMS=[['base','核定本薪（含應給付有薪假）'],['overtime','核定加班／假日加給'],['allowance','津貼'],['bonus','獎金'],['otherGross','其他應發']];
export const DEDUCT_ITEMS=[['labor','勞保'],['employment','就業保險'],['health','健保'],['leaveDeduct','其他假別扣款（不含特休）'],['pension','自提勞退'],['tax','所得稅'],['otherDeduct','其他扣款']];

// 此函式會原樣嵌入離線文件，不可使用外部閉包。未知與零嚴格分離；參考值不代入核定值。
export function calculatePayrollSnapshot(report,input,insurance){
 const money=v=>typeof v==='number'||typeof v==='string'&&v.trim()!==''?Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1e9?Math.round(Number(v)*100)/100:null:null;
 const positive=v=>{const n=money(v);return n>0?n:null;};
 const rounded=n=>Math.round((n+Number.EPSILON)*100)/100;
 const sum=xs=>xs.some(x=>x===null)?null:rounded(xs.reduce((a,b)=>a+b,0));
 const mode=input.mode==='hourly'?'hourly':input.mode==='monthly'?'monthly':'';
 const wage=positive(input.wage),rate=wage===null||!mode?null:mode==='monthly'?wage/240:wage;
 const start=report.startDate,end=report.endDate;
 const fullMonth=/^\d{4}-\d{2}-01$/.test(start)&&start.slice(0,7)===end.slice(0,7)&&Number(end.slice(8))===new Date(Date.UTC(Number(start.slice(0,4)),Number(start.slice(5,7)),0)).getUTCDate()&&!report.isPartialMonth;
 const validMinute=x=>Number.isInteger(x)&&x>=0&&x<=1440;
 const totals={work:0,ordinary:0,ot:0,annual:0,otherLeave:0,missing:0,review:0,valid:0};
 const leaves={},daysByType={};
 const rows=report.rows.map(r=>{
  if(r.status==='未登記'){totals.missing++;return {...r,reference:null,formula:'未登記；不推定缺勤或零工時'};}
  const w=r.workedMinutes,o=r.overtimeMinutes,l=r.leaveMinutes;
  const valid=[w,o,l,r.breakMinutes].every(validMinute)&&w<=720&&o<=w&&l<=720&&!(l&&(!r.leaveType||r.leaveType==='none'))&&!(r.leaveType==='annual'&&l+w>720)&&['workday','rest','holiday','weekly'].includes(r.dayType)&&!(w&&(!r.startTime||!r.endTime||r.endTime<=r.startTime))&&r.status==='已登記'&&!r.issues?.length;
  if(valid){totals.valid++;totals.work+=w;totals.ot+=o;if(r.dayType==='workday')totals.ordinary+=w-o;daysByType[r.dayType]=(daysByType[r.dayType]||0)+1;
   if(l){const key=r.leaveType==='annual'?'特別休假':r.leaveLabel||r.leaveType;leaves[key]=(leaves[key]||0)+l;if(r.leaveType==='annual')totals.annual+=l;else totals.otherLeave+=l;}}
  let reference=null,formula='人工核對：紀錄異常或適用條件未確認';
  if(valid){
   if(!w){reference=0;formula='無實際出勤；有薪假另見請假與本薪，不產生加班';}
   else if(r.dayType==='weekly')formula='例假出勤：僅法定例外，工資及補假人工核對';
   else if(r.dayType!=='workday'&&mode==='hourly')formula='時薪休息日／假日：依約定及已給工資人工核對';
   else if(rate===null)formula='先選擇薪制並輸入工資基準';
   else if(r.dayType==='workday'&&o===Math.max(0,w-480)&&o<=240){
    reference=rounded(rate*(Math.min(o/60,2)*4/3+Math.max(o/60-2,0)*5/3));
    formula='延時 '+o/60+' h：'+Math.min(o/60,2)+' × 4/3 + '+Math.max(o/60-2,0)+' × 5/3，乘時薪基準 '+rounded(rate);
   }else if(r.dayType==='rest'&&mode==='monthly'){
    reference=rounded(rate*(Math.min(w/60,2)*4/3+Math.min(Math.max(w/60-2,0),6)*5/3+Math.max(w/60-8,0)*8/3));
    formula='休息日 '+w/60+' h：'+Math.min(w/60,2)+' × 4/3 + '+Math.min(Math.max(w/60-2,0),6)+' × 5/3 + '+Math.max(w/60-8,0)+' × 8/3，乘 '+rounded(rate);
   }else if(r.dayType==='holiday'&&mode==='monthly'){
    const extra=Math.max(0,w/60-8);
    reference=rounded(rate*(8+Math.min(extra,2)*4/3+Math.max(extra-2,0)*5/3));
    formula='原薪外加 8 h + '+Math.min(extra,2)+' × 4/3 + '+Math.max(extra-2,0)+' × 5/3，乘 '+rounded(rate)+'；適用一般月薪且法定假日合法出勤';
   }
  }
  if(!valid||r.dayType==='weekly'&&w>0||mode==='hourly'&&r.dayType!=='workday'&&w>0||valid&&r.dayType==='workday'&&o!==Math.max(0,w-480))totals.review++;
  return {...r,reference,formula};
 });
 const known=rounded(rows.reduce((n,r)=>n+(r.reference??0),0)),pending=rows.filter(r=>r.reference===null).length;
 const baseRef=rate===null?null:mode==='monthly'&&fullMonth?wage:mode==='hourly'?rounded(rate*(totals.ordinary+totals.annual)/60):null;
 const amounts={};for(const key of ['base','overtime','allowance','bonus','otherGross','labor','employment','health','leaveDeduct','pension','tax','otherDeduct'])amounts[key]=money(input[key]);
 const gross=sum(['base','overtime','allowance','bonus','otherGross'].map(k=>amounts[k]));
 const deduction=sum(['labor','employment','health','leaveDeduct','pension','tax','otherDeduct'].map(k=>amounts[k]));
 const net=gross===null||deduction===null?null:rounded(gross-deduction);
 const laborGrade=money(input.laborGrade),healthGrade=money(input.healthGrade),dependents=money(input.dependents);
 const standard=input.standardInsurance===true&&fullMonth&&insurance;
 const ins={labor:standard&&insurance.labor?.includes(laborGrade)?Math.round(laborGrade*insurance.laborRate*.2):null,
  employment:standard&&insurance.year===2026&&insurance.labor?.includes(laborGrade)?Math.round(laborGrade*.01*.2):null,
  health:standard&&insurance.health?.includes(healthGrade)&&Number.isInteger(dependents)&&dependents>=0&&dependents<=3?Math.round(healthGrade*.0517*.3)*(1+dependents):null};
 const realDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 const annualValues=['annualAllowance','annualUsed','annualCarry','annualSettlement','annualAdjustment'].map(k=>money(input[k]));
 const annualComplete=input.annualChecked===true&&realDate(input.annualStart)&&realDate(input.annualEnd)&&input.annualStart<=input.annualEnd&&annualValues.every(x=>x!==null)&&String(input.annualNote||'').trim()!=='';
 const balance=annualComplete?rounded(annualValues[0]+annualValues[2]+annualValues[4]-annualValues[1]-annualValues[3]):null;
 const errors=[];
 if(rate===null)errors.push('薪制／工資基準尚未確認');
 if(!realDate(input.payDate)||input.payDate<end)errors.push('發薪日須有效且不早於結算結束日');
 if(gross===null||deduction===null)errors.push('每個核定金額均須填寫（不適用填 0）');
 if(net!==null&&net<0)errors.push('扣款大於應發，請核對');
 if(!totals.otherLeave&&amounts.leaveDeduct!==null&&amounts.leaveDeduct!==0)errors.push('未有有效其他假別，其他假別扣款須為 0；不得扣特休');
 if(input.reviewChecked!==true||!String(input.reviewNote||'').trim())errors.push('會計須核對出勤、工資條件、特休及保險，並記錄核對依據');
 return {mode,wage,rate,fullMonth,totals,leaves,daysByType,rows,known,pending,baseRef,amounts,gross,deduction,net,ins,annualComplete,balance,errors,confirmed:input.confirmed===true&&errors.length===0};
}

function safeJson(value){return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));}

// 執行器同時支援初次下載及離線另存；以 textContent 顯示所有原始人員／備註字串。
function offlinePayrollRuntime(calculate){
 const payload=document.querySelector('#wp-payroll-data');
 const original='<!doctype html>\n'+document.documentElement.outerHTML;
 const data=JSON.parse(payload.textContent),report=data.report,inputs={mode:'',payDate:report.payDate||'',...data.inputs};
 const $=id=>document.getElementById(id);
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
 const fmt=n=>n===null||n===undefined||n===''||!Number.isFinite(Number(n))?'待核對':Number(n).toLocaleString('zh-TW',{maximumFractionDigits:2});
 const cash=n=>n===null||n===undefined?'待核對':'NT$ '+fmt(n);
 const h=n=>n===null||n===undefined?'—':fmt(n/60)+' h';
 const days=n=>n===null?'待核對':fmt(n)+' 天';
 const pair=(label,value)=>{const box=make('div',undefined,'pair');box.append(make('span',label),make('strong',value));return box;};
 const field=(root,key,label,type='number',opts=[])=>{
  const el=make('label',undefined,type==='checkbox'?'check':'field');el.append(make('span',label));let ctrl;
  if(type==='select'){ctrl=make('select');for(const [v,t] of opts){const opt=make('option',t);opt.value=v;ctrl.append(opt);}}
  else if(type==='textarea')ctrl=make('textarea');else{ctrl=make('input');ctrl.type=type;if(type==='number'){ctrl.min='0';ctrl.max='1000000000';ctrl.step='0.01';}}
  if(type==='checkbox')ctrl.checked=inputs[key]===true;else ctrl.value=inputs[key]??'';
  ctrl.id='field-'+key;ctrl.addEventListener(type==='checkbox'||type==='select'?'change':'input',()=>{inputs[key]=type==='checkbox'?ctrl.checked:ctrl.value;inputs.confirmed=false;inputs.confirmedAt='';render();});el.append(ctrl);root.append(el);
 };
 const table=(headers,rows)=>{const t=make('table'),head=make('thead'),tr=make('tr');headers.forEach(x=>tr.append(make('th',x)));head.append(tr);t.append(head);const body=make('tbody');for(const row of rows){const r=make('tr');row.forEach(x=>r.append(make('td',String(x??'—'))));body.append(r);}t.append(body);return t;};
 const set=(id,children)=>$(id).replaceChildren(...children);
 $('person').textContent=report.employeeName;$('period').textContent=report.startDate+' 至 '+report.endDate;$('version').textContent=data.version;
 field($('basis'),'mode','薪制','select',[['','請選擇'],['monthly','月薪制'],['hourly','時薪制']]);field($('basis'),'wage','工資基準（元）');field($('basis'),'payDate','發薪日','date');
 field($('insurance'),'standardInsurance','一般全月投保條件已確認','checkbox');
 field($('insurance'),'laborGrade','勞保實際投保級距');
 field($('insurance'),'healthGrade','健保實際投保級距');
 field($('insurance'),'dependents','健保計費眷口數（0–3）');
 for(const [k,t] of data.payItems)field($('pay-fields'),k,t);
 for(const [k,t] of data.deductItems)field($('deduct-fields'),k,t);
 field($('review'),'employeeNote','員工通知補充（選填）','textarea');
 field($('review'),'reviewNote','會計核對依據（含例外、薪資項目與其他扣款說明）','textarea');field($('review'),'reviewChecked','已核對工資、工時、特休、保險與全部例外','checkbox');
 for(const [k,t,type] of [['annualStart','特休期間起始','date'],['annualEnd','特休期間結束','date'],['annualAllowance','本期核給（小時）'],['annualUsed','截至核對日累計已使用（小時）'],['annualCarry','遞延（小時）'],['annualAdjustment','已確認額外給予（小時）'],['annualSettlement','已折現／其他已結算額度（小時）'],['annualCash','未休工資核對金額（元）'],['annualNote','特休帳本來源／核對日期','textarea'],['annualChecked','已取得完整特休帳本並核對','checkbox']])field($('annual-fields'),k,t,type);
 let tab='overview';function select(name){tab=name;for(const b of document.querySelectorAll('[data-tab]')){b.setAttribute('aria-selected',String(b.dataset.tab===name));}for(const p of document.querySelectorAll('[data-page]'))p.hidden=p.dataset.page!==name;}
 for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>select(b.dataset.tab));
 function render(){
  const s=calculate(report,inputs,data.insurance);
  const status=s.confirmed?'會計已核定':'草稿 · 尚未核定';
  $('status').textContent=status;$('status').className=s.confirmed?'status ok':'status warn';
  set('references',[pair('時薪參考',cash(s.rate)),pair('本薪參考'+(s.mode==='hourly'?'（已知普通工時＋特休）':'（完整月）'),cash(s.baseRef)),pair('已知加給參考',cash(s.rate===null?null:s.known)),pair('待核對日期',days(s.pending)),pair('正式總額',s.pending?'參考值不完整':'仍須會計核定')]);
  set('insurance-refs',[pair('勞保參考',cash(s.ins.labor)),pair('就保參考',cash(s.ins.employment)),pair('健保參考',cash(s.ins.health))]);
  set('totals',[pair('應發合計',cash(s.gross)),pair('應扣合計',cash(s.deduction)),pair('實領',cash(s.net))]);
  set('errors',s.errors.map(e=>make('li',e)));$('confirm').disabled=s.errors.length!==0||s.confirmed;
  set('stats',[pair('結算天數',days(report.days)),pair('已登記／未登記',report.recordedDays+' / '+s.totals.missing+' 天'),pair('有效實際工時',h(s.totals.work)),pair('一般正常工時',h(s.totals.ordinary)),pair('已登記加班',h(s.totals.ot)),pair('有效特休（有薪）',h(s.totals.annual)),pair('其他請假',h(s.totals.otherLeave)),pair('異常／人工核對',days(s.totals.review)),pair('有效日別筆數',Object.entries(s.daysByType).map(([k,v])=>({workday:'一般',rest:'休息日',holiday:'假日',weekly:'例假'}[k]+': '+v)).join('、')||'無已核對紀錄')]);
  set('leave-summary',[table(['假別','有效已登記時數'],Object.entries(s.leaves).map(([k,v])=>[k,h(v)])),pair('結算期特休',h(s.totals.annual)),pair('特休扣薪','0（合法有效特休）'),pair('已核對本期可用餘額',s.balance===null?'待核對（非零）':fmt(s.balance)+' h')]);
  set('daily',[table(['日期','星期','日別','上班','下班','休息','正常工時*','實際工時','加班','假別','請假','加給參考','狀態／備註'],s.rows.map(r=>[r.date,r.weekday,r.dayTypeLabel,r.startTime||'—',r.endTime||'—',h(r.breakMinutes),r.dayType==='workday'&&r.workedMinutes!==null?h(r.workedMinutes-r.overtimeMinutes):'—',h(r.workedMinutes),h(r.overtimeMinutes),r.leaveLabel||'—',h(r.leaveMinutes),cash(r.reference),[r.status,...(r.issues||[]),r.notes].filter(Boolean).join('；')]))]);
  set('calculation',[pair('工資基準',cash(s.wage)),pair('每小時基準',s.mode==='monthly'?cash(s.wage)+' ÷ 240 = '+cash(s.rate):cash(s.rate)),pair('本薪參考',cash(s.baseRef)),pair('已知加給小計（非總額）',cash(s.rate===null?null:s.known)),pair('待核對日期',days(s.pending)),pair('申報級距候選（需確認）',data.insurance?('勞保 '+data.insurance.labor.join('、')+'；健保 '+(data.insurance.health?.join('、')||'待核對')):'待核對'),pair('保險適用版本',data.insurance?data.insurance.year+' 年，一般全月': '期間／年份不適用自動參考'),pair('勞保參考公式',data.insurance?fmt(inputs.laborGrade)+' × '+fmt(data.insurance.laborRate*100)+'% × 20% = '+cash(s.ins.labor):'人工核對'),pair('就保參考公式',data.insurance?.year===2026?fmt(inputs.laborGrade)+' × 1% × 20% = '+cash(s.ins.employment):'人工核對'),pair('健保參考公式',data.insurance?.health?fmt(inputs.healthGrade)+' × 5.17% × 30%（每人四捨五入）× (1 + '+(inputs.dependents||'待填')+') = '+cash(s.ins.health):'人工核對'),pair('特休餘額（已核對帳本）',s.balance===null?'待核對':fmt(inputs.annualAllowance)+' + '+fmt(inputs.annualCarry)+' + '+fmt(inputs.annualAdjustment)+' − '+fmt(inputs.annualUsed)+' − '+fmt(inputs.annualSettlement)+' = '+fmt(s.balance)+' h'),pair('已確認未休特休工資（另列入核定應發）',s.annualComplete?cash(inputs.annualCash===''||inputs.annualCash===undefined?null:Number(inputs.annualCash)):'待核對'),pair('應發',data.payItems.map(([k])=>cash(s.amounts[k])).join(' + ')+' = '+cash(s.gross)),pair('應扣',data.deductItems.map(([k])=>cash(s.amounts[k])).join(' + ')+' = '+cash(s.deduction)),pair('實領',cash(s.gross)+' − '+cash(s.deduction)+' = '+cash(s.net))]);
  set('daily-formulas',[table(['日期','參考計算依據','加給（元）'],s.rows.map(r=>[r.date,r.formula,cash(r.reference)]))]);
  $('notice-status').textContent=status;$('notice-status').className=s.confirmed?'status ok':'status warn';
  set('notice-info',[pair('員工',report.employeeName),pair('結算期間',report.startDate+' 至 '+report.endDate),pair('發薪日期',inputs.payDate||'待確認'),pair('薪制',s.mode==='monthly'?'月薪制':s.mode==='hourly'?'時薪制':'待確認'),pair('有效已登記特休',h(s.totals.annual)),pair('特休工資','有薪／不扣薪'),pair('已核對特休餘額',s.balance===null?'待核對':fmt(s.balance)+' h'),pair('特休期間',s.annualComplete?inputs.annualStart+' 至 '+inputs.annualEnd:'待核對')]);
  set('notice-gross',data.payItems.map(([k,t])=>pair(t,cash(s.amounts[k]))));
  set('notice-deduct',data.deductItems.map(([k,t])=>pair(t,cash(s.amounts[k]))));
  set('notice-total',[pair('應發',cash(s.gross)),pair('應扣',cash(s.deduction)),pair('實領金額',cash(s.net)),pair('核定時間',s.confirmed?inputs.confirmedAt||'已核定':'未核定')]);
  $('notice-note').textContent=inputs.employeeNote||'';
 }
 $('confirm').addEventListener('click',()=>{const s=calculate(report,inputs,data.insurance);if(!s.errors.length){inputs.confirmed=true;inputs.confirmedAt=new Date().toISOString();render();}});
 $('save').addEventListener('click',()=>{
  // 用首次載入的原始模板，不包含動態 DOM 或舊輸入；JSON 脫逸避免結束 script。
  const doc=new DOMParser().parseFromString(original,'text/html');
  doc.querySelector('#wp-payroll-data').textContent=JSON.stringify({...data,inputs}).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  const blob=new Blob(['<!doctype html>\n'+doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download='WorkPulse-薪資-'+report.employeeName.replace(/[\\/:*?"<>|]/g,'_').slice(0,40)+'-'+report.startDate+'-'+report.endDate+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 $('print').addEventListener('click',()=>{select('notice');window.print();});
 select(tab);render();
}

export function createPayrollHtml(report,inputs={}){
 const data=safeJson({version:PAYROLL_HTML_VERSION,report,inputs,insurance:report.isPartialMonth?null:payrollInsuranceRules(report.startDate,report.endDate),payItems:PAY_ITEMS,deductItems:DEDUCT_ITEMS});
 return '<!doctype html>\n'+`<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'"><title>WorkPulse 離線薪資工作台</title><style>
 :root{font-family:system-ui,"Microsoft JhengHei",sans-serif;color:#183049;background:#f3f6fa;font-size:14px}*{box-sizing:border-box}body{margin:0}main{max-width:1600px;margin:auto;padding:21px}h1,h2,h3,p{margin:0 0 10px}h1{font-size:24px}h2{font-size:19px}h3{font-size:15px;color:#284c70}p{line-height:1.5}.muted{color:#536b80;font-size:12px}.head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:13px}.head small{color:#536b80}.tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid #d9e1ec;margin-bottom:14px;padding-bottom:8px}button{font:inherit;font-weight:650;border:1px solid #b9c8d8;background:white;color:#264661;padding:8px 12px;border-radius:8px;cursor:pointer}button[aria-selected=true],button.primary{color:white;background:#185eac;border-color:#185eac}button:disabled{opacity:.5;cursor:not-allowed}.grid{display:grid;grid-template-columns:30% minmax(0,40%) minmax(0,30%);gap:10px;padding-right:20px}.card{background:white;border:1px solid #d8e3ed;border-radius:12px;padding:13px;min-width:0}.stack{display:grid;gap:10px;align-content:start}.fields{display:grid;gap:5px}.field{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:6px;min-width:0;font-size:13px}.field input,.field select,.field textarea{font:inherit;min-width:0;width:100%;border:1px solid #a9bacd;border-radius:5px;background:#fff;color:#172f49;padding:5px 6px}.field textarea{min-height:57px;resize:vertical}.check{display:flex;align-items:center;gap:8px;font-size:12px}.check input{order:-1}.pair{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:5px 0;border-bottom:1px solid #edf1f6;overflow-wrap:anywhere}.pair span{color:#536b80}.pair strong{text-align:right;min-width:0;font-variant-numeric:tabular-nums}.status{font-weight:700;padding:5px 10px;border-radius:5px}.warn{background:#fff3d4;color:#825100}.ok{background:#ddf4e8;color:#17643c}.result .pair:last-child{font-size:20px;color:#0757a1}.actions{display:flex;gap:7px;flex-wrap:wrap}.split{display:grid;grid-template-columns:1fr 1fr;gap:12px}.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px 18px}.scroll{overflow:auto;max-width:100%}table{border-collapse:collapse;width:100%;font-size:12px}th,td{text-align:left;border-bottom:1px solid #dfe6ef;padding:7px;vertical-align:top;overflow-wrap:anywhere}td{min-width:60px}th{background:#e7eff8;color:#203e5b}tr:nth-child(even){background:#fafcff}ul{padding-left:19px;font-size:12px;color:#8a510b;margin:7px 0}.notice{max-width:1050px;margin:auto;background:#fff;border:1px solid #d9e2ec;border-radius:8px;padding:24px}.notice h1{margin-bottom:12px}.notice .pair{padding:8px 0}.notice .result{margin-top:12px}.notice-footer{white-space:pre-wrap;overflow-wrap:anywhere}.section-gap{margin-top:12px}[hidden]{display:none!important}@media(max-width:850px){main{padding:12px}.grid,.split,.stats{grid-template-columns:1fr;padding-right:0}.tabs{gap:4px}.field{grid-template-columns:1fr 1fr}.head h1{font-size:20px}.notice{padding:12px}}@page{size:A4 landscape;margin:12mm}@media print{body{background:white;color:black}main{padding:0;max-width:none}main>.head,.tabs,.no-print,[data-page]:not([data-page=notice]){display:none!important}[data-page=notice]{display:block!important}.notice{border:none;padding:0;max-width:none}.split{grid-template-columns:1fr 1fr}.stats{grid-template-columns:repeat(3,minmax(0,1fr))}.card{border-color:#bbb;break-inside:avoid}.pair{break-inside:avoid}.notice-footer{break-inside:auto}.status{border:1px solid #888;background:white;color:black}}
 </style></head><body><main><header class="head"><div><h1>WorkPulse 薪資工作台</h1><strong id="person"></strong>　<span id="period"></span>　<small id="version"></small></div><div id="status" aria-live="polite"></div></header><nav class="tabs" aria-label="薪資報表分頁"><button data-tab="overview">試算總覽</button><button data-tab="attendance">出勤明細</button><button data-tab="calculation">計算依據</button><button data-tab="notice">員工通知單</button></nav>
 <section data-page="overview"><div class="grid"><div class="stack"><article class="card"><h2>薪資基準</h2><div id="basis" class="fields"></div><div id="references"></div></article><article class="card"><h3>投保參考（非核定）</h3><div id="insurance" class="fields"></div><div id="insurance-refs"></div></article></div><div class="stack"><article class="card"><h2>應發金額</h2><div id="pay-fields" class="fields"></div><h2 class="section-gap">應扣金額</h2><div id="deduct-fields" class="fields"></div><p class="muted section-gap">請填核定金額；不適用填 0，未知留白。特休不得扣薪。</p></article></div><div class="stack"><article class="card result"><h2>薪資結算</h2><div id="totals"></div><ul id="errors"></ul><div id="review" class="fields"></div><div class="actions section-gap"><button class="primary" id="confirm">確認核定</button><button id="save">另存可編輯 HTML</button><button id="print">列印／PDF</button></div></article><article class="card"><p class="muted">所有輸入僅留在此檔記憶體；另存才會保留。無雲端回寫、檔案未加密，請存於私人位置。列印只包含員工通知單，未核定會標示草稿。</p></article></div></div></section>
 <section data-page="attendance" hidden><article class="card"><h2>結算期間出勤統計</h2><div class="stats" id="stats"></div><p class="muted">僅合計有效紀錄，缺日期與異常不當作零或缺勤。*正常工時為一般工作日已登記實際工時減延時；其他日別由會計核對。</p></article><article class="card section-gap"><h2>請假及特休統計</h2><div id="leave-summary"></div><p class="muted">特休是有薪請假，與實際工時、加班分開；完整年度帳本由會計核對，不能由單月推定。折現金額如應發請列入適當應發項目。</p><div id="annual-fields" class="fields"></div></article><article class="card section-gap"><h2>逐日出勤紀錄</h2><div class="scroll" id="daily"></div></article></section>
 <section data-page="calculation" hidden><article class="card"><h2>計算依據與代入數值</h2><div id="calculation"></div><p class="muted">一般月薪普通日、休息日、法定假日工作參考；特殊班表、例假、時薪假日、跨午夜及非完整月須人工處理。原約定工資、投保身分、級距及有效假別必須確認。已知小計非完整應付額。</p><p class="muted">法規依據：勞動基準法第 23、24、36、38、39、40 條（勞動部法令查詢系統 laws.mol.gov.tw）；勞保、就保及健保實際申報以主管機關及帳單為準。年度規則不適用時不自動填入。</p></article><article class="card section-gap"><h2>逐日加給公式</h2><div class="scroll" id="daily-formulas"></div></article></section>
 <section data-page="notice" hidden><article class="notice"><header class="head" style="display:flex"><h1>員工薪資通知單</h1><span id="notice-status"></span></header><div class="stats" id="notice-info"></div><div class="split section-gap"><div class="card"><h2>應發明細</h2><div id="notice-gross"></div></div><div class="card"><h2>應扣明細</h2><div id="notice-deduct"></div></div></div><div class="card result" id="notice-total"></div><p class="notice-footer" id="notice-note"></p><p class="muted">WorkPulse · 個人薪資資料，請妥善保管。</p></article></section>
 </main><script type="application/json" id="wp-payroll-data">${data}</script><script>(${offlinePayrollRuntime.toString()})(${calculatePayrollSnapshot.toString()});</script></body></html>`;
}
