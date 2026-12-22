import {APP_VERSION} from '../../shared/release.js';
import {esc} from '../../shared/utils.js';

// 僅輸出已授權、套用全部篩選後的工作列。靜態圖表與明細在停用 JS 時仍可讀。
export function createJournalHtml(report,period,statuses={}){
 if(!report?.rows?.length)throw Error('這段期間沒有符合條件的工作日誌');
 const num=n=>Number(n).toLocaleString('zh-TW',{maximumFractionDigits:2});
 const renderPanel=rows=>{
 const days=new Map(),types=new Map(),projects=new Map(),hours=rows.reduce((sum,r)=>sum+r.hours,0),completed=rows.filter(r=>r.status==='done').length;
 for(const r of rows){
  projects.set(r.project,(projects.get(r.project)||0)+r.hours);
  if(!days.has(r.date))days.set(r.date,new Map());
  const people=days.get(r.date);
  if(!people.has(r.employeeId))people.set(r.employeeId,[]);
  people.get(r.employeeId).push(r);
  const key=r.category||'未分類';types.set(key,(types.get(key)||0)+r.hours);
 }
 const bars=(title,items)=>'<article><h2>'+title+'</h2>'+items.map(([label,value])=>'<div class="bar"><span>'+esc(label)+'</span><meter min="0" max="'+Math.max(1,hours)+'" value="'+Number(value)+'"></meter><b>'+num(value)+' h</b></div>').join('')+'</article>';
 const detail=[...days].map(([date,people],i)=>{
  const dayHours=[...people.values()].flat().reduce((v,r)=>v+r.hours,0);
  const groups=[...people.values()].map(rows=>{
   const first=rows[0];
   const work=rows.map(r=>`<section><div class="line"><b>${esc(r.project)} · ${esc(r.category)}</b><span>${esc(statuses[r.status]||r.status)}　${num(r.hours)} h</span></div>${r.title&&r.title!==r.category?'<strong>'+esc(r.title)+'</strong>':''}<p>${esc(r.description)}</p>${r.result?'<p class="result">成果　'+esc(r.result)+'</p>':''}</section>`).join('');
   const notes=[...new Set(rows.map(r=>[r.note&&'當日備註　'+r.note,r.tomorrow&&'明日計畫　'+r.tomorrow].filter(Boolean).join('\n')).filter(Boolean))];
   return '<h3>'+esc(first.employeeName)+'</h3>'+work+notes.map(t=>'<aside>'+esc(t)+'</aside>').join('');
  }).join('');
  return `<details ${i===0?'open':''}><summary>${esc(date)}　${people.size} 人 <b>${num(dayHours)} h</b></summary>${groups}</details>`;
 }).join('');
 return `<div class="grid kpis">${[['工作日數',days.size],['工作項目',rows.length],['投入工時',num(hours)+' h'],['完成率',Math.round(completed/rows.length*100)+'%']].map(([k,v])=>'<article>'+k+'<b>'+v+'</b></article>').join('')}</div>
 <small>已完成 ${completed} 項，未完成 ${rows.length-completed} 項。投入工時不作為出勤或加班依據。</small>
 <div class="grid">${bars('專案投入',[...projects].sort((a,b)=>b[1]-a[1]))}${bars('工作類型',[...types].sort((a,b)=>b[1]-a[1]))}</div><h2>逐日工作紀錄</h2>${detail}`;
 };
 const people=new Map();for(const r of report.rows){if(!people.has(r.employeeId))people.set(r.employeeId,[]);people.get(r.employeeId).push(r);}
 const panels=[['全部人員',report.rows],...[...people.values()].map(rows=>[rows[0].employeeName,rows])];
 return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none'; base-uri 'none'"><title>WorkPulse 工作日誌 · ${esc(period)}</title><style>
 *{box-sizing:border-box}body{margin:0;background:#f4f7fa;color:#173449;font:15px/1.6 system-ui,sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}main{max-width:1080px;padding:clamp(14px,3vw,32px);margin:auto}header,.line,.tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}header{padding-bottom:15px;border-bottom:3px solid #1a6dce}h1,h2,h3,p{margin:0}h1{font-size:25px}h2{font-size:17px}h3{font-size:15px;color:#215ea2;margin-top:12px}.line span,small{color:#516981}button{border:1px solid #becfe1;background:white;color:#19588f;padding:10px 15px;border-radius:9px;font:inherit;cursor:pointer}header button{background:#1264c7;color:white;border-color:transparent}article,details{background:white;border:1px solid #dce6ed;border-radius:12px;padding:14px;min-width:0}details{margin-top:9px}summary{cursor:pointer;font-weight:650}summary b{float:right}.grid{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr));margin:16px 0}.kpis{grid-template-columns:repeat(4,minmax(0,1fr))}.kpis b{display:block;color:#145eab;font-size:23px}.bar{display:grid;grid-template-columns:1fr 1.4fr auto;align-items:center;gap:10px;margin:10px 0;font-size:14px}meter{width:100%;min-width:0}meter::-webkit-meter-optimum-value{background:#248679}section{border-top:1px solid #e4ebf0;padding:10px 0}p,aside{white-space:pre-wrap}.result{color:#146c58}aside{background:#f2f6fa;padding:10px;border-radius:6px}.tools{margin-top:20px}@media(max-width:640px){.grid{grid-template-columns:1fr}.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}@media print{body{background:white}button{display:none}main{padding:0}section,summary,.bar{break-inside:avoid}summary{break-after:avoid}details{border:0;padding:0}}
 [hidden]{display:none!important}.people-tabs{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.people-tabs button[aria-pressed=true]{background:#1464bb;color:white;border-color:#1464bb}.person-title{color:#18588f;margin-top:12px}.tools{justify-content:flex-end}@media print{.people-tabs,.tools,[hidden]{display:none!important}} </style></head><body><main><header><div><h1>工作日誌報告</h1><small>WorkPulse　${esc(period)}　·　${report.byEmployee.length} 人　·　${APP_VERSION}</small></div><button id="print">列印／PDF</button></header>
 <nav class="people-tabs" aria-label="工作紀錄人員">${panels.map(([name,rows],i)=>'<button type="button" data-person="'+i+'" aria-pressed="'+(i===0)+'">'+esc(name)+' · '+rows.length+' 項</button>').join('')}</nav>
 <div class="tools"><button id="toggle">全部展開</button><button id="print-all">列印全部人員</button></div>
 ${panels.map(([name,rows],i)=>'<div class="person-panel" data-index="'+i+'" '+(i?'hidden':'')+'><h2 class="person-title">'+esc(name)+'</h2>'+renderPanel(rows)+'</div>').join('')}</main><script>
 const panels=Array.from(document.querySelectorAll('.person-panel')),tabs=Array.from(document.querySelectorAll('[data-person]')),toggle=document.getElementById('toggle');let active=0,prior,priorPanel;
 const days=()=>Array.from(panels[active].querySelectorAll('details'));
 function label(){toggle.textContent=days().every(d=>d.open)?'全部收合':'全部展開'}
 function select(i){active=i;panels.forEach((p,n)=>p.hidden=i!==n);tabs.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));label();}
 for(const [i,b] of tabs.entries())b.onclick=()=>select(i);
 for(const day of document.querySelectorAll('details'))day.ontoggle=label;label();
 toggle.onclick=()=>{const open=!days().every(d=>d.open);for(const d of days())d.open=open};
 document.getElementById('print').onclick=()=>window.print();
 document.getElementById('print-all').onclick=()=>{priorPanel=active;select(0);window.print()};
 window.onbeforeprint=()=>{prior=days().map(d=>[d,d.open]);for(const d of days())d.open=true};
 window.onafterprint=()=>{if(prior)prior.forEach(([d,open])=>d.open=open);if(priorPanel!==undefined){select(priorPanel);priorPanel=undefined;}};
 </script></body></html>`;
}
