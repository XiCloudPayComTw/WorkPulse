import {createPreviewData,dashboard,months,units} from './data.js';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v.toLocaleString('zh-TW');
const tabs=[['overview','美工總覽','◈'],['projects','案件進度','▤'],['templates','製作項目庫','▦'],['printing','印刷管理','▣'],['statistics','庫存與統計','◷']];
const colors=['#d32a82','#7140c6','#087eae','#b9580d','#128264','#5f7295'];
let data=createPreviewData(),tab='overview',empty=false;
$('month').innerHTML=months.map(m=>'<option value="'+m+'">'+m.replace('-',' 年 ')+' 月</option>').join('');
$('month').value=months.at(-1);$('unit').innerHTML=units.map(u=>'<option>'+u+'</option>').join('');
function nav(){ $('nav').innerHTML=tabs.map(([id,title,icon])=>'<button type="button" data-tab="'+id+'" '+(id===tab?'aria-current="page" class="active"':'')+'><span aria-hidden="true">'+icon+'</span>'+title+'</button>').join(''); }
const panel=(title,subtitle,body,cls='')=>'<article class="panel '+cls+'"><header><h2>'+title+'</h2><p>'+subtitle+'</p></header>'+body+'</article>';
const emptyPanel=(text='目前沒有資料')=>'<div class="empty"><strong>'+text+'</strong><span>新增正式紀錄的功能尚未啟用</span></div>';
const table=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function trend(v,unit){
 if(!v.hasData)return emptyPanel('尚無印刷或出庫紀錄');
 const w=600,h=190,px=48,py=18,max=Math.max(1,...v.trends.flatMap(t=>[t.printed,t.issued])),x=i=>px+i*(w-px-16)/Math.max(1,v.trends.length-1),y=n=>h-32-n*(h-32-py)/max;
 const path=k=>v.trends.map((t,i)=>(i?'L':'M')+x(i)+' '+y(t[k])).join(' ');
 const grid=[0,.25,.5,.75,1].map(k=>'<line x1="'+px+'" x2="'+(w-16)+'" y1="'+y(max*k)+'" y2="'+y(max*k)+'" stroke="#e5eaf0"/><text x="40" y="'+(y(max*k)+4)+'" text-anchor="end">'+num(Math.round(max*k))+'</text>').join('');
 const points=k=>v.trends.map((t,i)=>'<circle cx="'+x(i)+'" cy="'+y(t[k])+'" r="4" fill="'+(k==='printed'?colors[0]:colors[2])+'"><title>'+esc(t.month+' '+num(t[k])+' '+unit)+'</title></circle>').join('');
 const area=path('printed')+' L'+x(v.trends.length-1)+' '+y(0)+' L'+x(0)+' '+y(0)+'Z';
 return '<div class="legend"><span><i style="--dot:'+colors[0]+'"></i>印刷量</span><span><i style="--dot:'+colors[2]+'"></i>淨出庫量</span><span>'+esc(unit)+'</span></div><svg class="trend" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="各月印刷及出庫趨勢">'+grid+'<path d="'+area+'" fill="#fce8f3"/><path d="'+path('printed')+'" fill="none" stroke="'+colors[0]+'" stroke-width="3" stroke-linejoin="round"/><path d="'+path('issued')+'" fill="none" stroke="'+colors[2]+'" stroke-width="3" stroke-linejoin="round"/>'+points('printed')+points('issued')+v.trends.map((t,i)=>'<text x="'+x(i)+'" y="184" text-anchor="middle">'+Number(t.month.slice(5))+'月</text>').join('')+'</svg><details><summary>查看圖表數值</summary>'+table(['月份','印刷量','淨出庫量'],v.trends.map(t=>[t.month,num(t.printed),num(t.issued)]))+'</details>';
}
function composition(v,unit){
 const positive=v.rows.filter(r=>r.netIssued>0),total=positive.reduce((s,r)=>s+r.netIssued,0);
 if(!total||v.rows.some(r=>r.netIssued<0))return emptyPanel('無可顯示的非負出庫組成');
 let offset=0;const circles=positive.map(r=>{const length=r.netIssued/total*251.3274,c=colors[v.rows.indexOf(r)%colors.length],str='<circle cx="62" cy="62" r="40" fill="none" stroke="'+c+'" stroke-width="18" stroke-dasharray="'+length+' '+(251.3274-length)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 62 62)"/>';offset+=length;return str;}).join('');
 return '<div class="donut-wrap"><svg viewBox="0 0 124 124" role="img" aria-label="淨出庫品項組成"><circle cx="62" cy="62" r="40" fill="none" stroke="#eef1f5" stroke-width="18"/>'+circles+'<text x="62" y="59" class="donut-total" text-anchor="middle">'+num(total)+'</text><text x="62" y="75" text-anchor="middle">'+esc(unit)+'</text></svg><div class="composition">'+positive.map(r=>'<div><i style="--dot:'+colors[v.rows.indexOf(r)%colors.length]+'"></i><span>'+esc(r.product.name)+'</span><strong>'+Math.round(r.netIssued/total*100)+'%</strong></div>').join('')+'</div></div>';
}
function kpis(v,unit){
 return '<div class="kpis">'+[['進行中案件',v.projects.length?num(v.active):'—','案','pink','目前案件狀態'],['印刷量',v.hasData?num(v.printed):'—',unit,'violet','本月實際印刷'],['淨出庫量',v.hasData?num(v.issued):'—',unit,'blue','本月交付扣退回'],['期末庫存',v.hasData?num(v.stock):'—',unit,'orange','所選月份月底']].map(([label,n,u,c,desc])=>'<article class="metric '+c+'"><span>'+label+'</span><div><strong>'+n+'</strong> <small>'+esc(u)+'</small></div><p>'+desc+'</p></article>').join('')+'</div>';
}
function projectRows(v){return v.projects.length?table(['案件名稱','截止日','完成項目','製作進度'],v.projects.map(p=>[esc(p.title),esc(p.dueDate),p.progress.completed+' / '+p.progress.total,'<div class="progress"><progress max="100" value="'+(p.progress.percent??0)+'" aria-label="'+esc(p.title)+'"></progress><strong>'+(p.progress.percent===null?'未配置':p.progress.percent+'%')+'</strong></div>'])):emptyPanel('尚無案件');}
function activity(v){return v.activities.length?'<ol class="timeline">'+v.activities.map(e=>'<li><i style="--dot:'+(e.kind==='receipt'?colors[4]:colors[2])+'"></i><div><strong>'+esc(e.product.name)+'</strong><small>'+esc(e.date+' · '+(e.kind==='receipt'?'點收入庫':e.store?.name??'異動'))+'</small></div><b>'+(e.kind==='receipt'?'+':'−')+num(e.quantity)+' '+esc(e.unit)+'</b></li>').join('')+'</ol>':emptyPanel('尚無庫存異動');}
function ranking(v){const rows=[...v.rows].sort((a,b)=>b.adoptedStores-a.adoptedStores||b.netIssued-a.netIssued);return rows.length?table(['品項 / 規格','採用店家','採用率','淨出庫','期末庫存'],rows.map(r=>[esc(r.product.name+' · '+r.product.specification),num(r.adoptedStores)+' 家',r.adoptionRate===null?'—':Math.round(r.adoptionRate*100)+'%',num(r.netIssued)+' '+esc(r.unit),num(r.stock)+' '+esc(r.unit)])):emptyPanel('尚無品項資料');}
function render(){
 const unit=$('unit').value,v=dashboard(data,{month:$('month').value,unit});
 const headings={overview:'美工總覽',projects:'案件進度',templates:'製作項目庫',printing:'印刷管理',statistics:'庫存與統計'};
 let body='<div class="section-title"><h2>'+headings[tab]+'</h2><span class="muted">'+(empty?'空資料模式':'展示資料')+'</span></div>';
 if(tab==='overview')body+='<div class="chart-grid">'+panel('印刷與需求趨勢','實際生產與淨交付 · 按月',trend(v,unit))+panel('出庫品項組成','所選月份 · '+esc(unit),composition(v,unit))+'</div>'+kpis(v,unit)+'<div class="bottom-grid">'+panel('近期異動','印刷入庫及店家交付',activity(v))+panel('案件製作進度','目前工作清單完成率',projectRows(v))+'</div>'+panel('店家採用排行','同店不重複計算 · 示範母數',ranking(v));
 if(tab==='projects')body+=panel('案件清單','本批為檢視介面，下一批新增拖曳與編輯',projectRows(v));
 if(tab==='templates')body+=panel('製作項目庫','示範標準項目，尚未開放編輯',data.templates.length?'<div class="template-grid">'+data.templates.map(t=>'<div class="template"><small>'+esc(t.category)+'</small><strong>'+esc(t.title)+'</strong></div>').join('')+'</div>':emptyPanel('尚無製作項目'));
 if(tab==='printing')body+=panel('印刷批次','印刷量不等於入庫量，尚未開放正式登記',v.batches.length?table(['批次','日期','品項','預計印刷','實際印刷'],v.batches.map(b=>[esc(b.id),esc(b.date),esc(b.product.name),num(b.planned)+' '+esc(unit),num(b.printed)+' '+esc(unit)])):emptyPanel('尚無印刷批次'));
 if(tab==='statistics')body+=kpis(v,unit)+panel('庫存與需求分析','品項採用數、淨出庫、期末庫存',ranking(v))+panel('各月需求趨勢','按相同計量單位比較',trend(v,unit));
 $('content').innerHTML=body;
 document.body.dataset.view=tab;document.body.dataset.unit=unit;document.body.dataset.empty=String(empty);
 document.body.dataset.printed=String(v.printed);document.body.dataset.stock=String(v.stock);
}
$('nav').addEventListener('click',e=>{const button=e.target.closest('[data-tab]');if(!button)return;tab=button.dataset.tab;nav();render();$('nav').querySelector('[aria-current=page]').focus();});
$('month').addEventListener('change',render);$('unit').addEventListener('change',render);
$('mode').addEventListener('click',()=>{empty=!empty;data=createPreviewData(empty);$('mode').textContent=empty?'恢復展示資料':'查看空資料';$('mode').setAttribute('aria-pressed',String(empty));render();});
nav();render();
