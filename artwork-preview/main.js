// 獨立美工工作區入口：載入展示資料、案件控制器及印刷介面，不匯入原網站。
import {createPreviewData,dashboard,months,units} from './data.js';
import {addCase,addTemplate,applyCase,applyDrop,reorderAtSlot} from './projects.js';
import {projectEditor,templateCards,templateForm} from './project-ui.js';
import {addPrintProduct,addPrintBatch,setPrintedQuantity,parsePrintQuantity} from './printing.js';
import {printingEditor} from './printing-ui.js';
import {recordMovement,movementDelta,movementLabels} from './stock.js';
import {stockEditor} from './stock-ui.js';
import {demandEditor} from './demand-ui.js';
// 共用 DOM 查找、文字轉義與數字格式；使用者文字不得直接插入 HTML。
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v.toLocaleString('zh-TW');
// 頂部五個功能頁及圖表顏色設定。
const tabs=[['overview','美工總覽','◈'],['projects','案件進度','▤'],['templates','製作項目庫','▦'],['printing','印刷管理','▣'],['stock','庫存管理','▥'],['statistics','需求統計','◷']];
const colors=['#d32a82','#7140c6','#087eae','#b9580d','#128264','#5f7295'];
// 展示狀態只存在記憶體；切換空資料或重新開啟會重建。
let data=createPreviewData(),tab='overview',empty=false,selected=data.projects[0]?.id??null,drag=null,serial=0,stockStore='all',demandProduct=null;
// 展示用識別碼、目前案件、操作訊息及拖曳清理。
const newId=prefix=>prefix+'-preview-'+(++serial);
const current=()=>data.projects.find(p=>p.id===selected);
const announce=message=>{$('feedback').textContent=message;};
function clearDrag(){drag=null;$('content').classList.remove('dragging');$('content').querySelectorAll('.drop-slot.over').forEach(n=>n.classList.remove('over'));}
// 所有案件異動經版本守衛；成功才重新渲染，失敗則保留資料並顯示訊息。
function commit(command){const p=current();if(!p)throw Error('請先選擇案件');data=applyCase(data,p.id,p.revision,command);}
function update(fn,message,focus){try{fn();render();announce(message);if(focus)focus();}catch(e){announce(e.message);}}
// 初始化月份與計量單位，避免不同單位混加。
$('month').innerHTML=months.map(m=>'<option value="'+m+'">'+m.replace('-',' 年 ')+' 月</option>').join('');
$('month').value=months.at(-1);$('unit').innerHTML=units.map(u=>'<option>'+u+'</option>').join('');
// 依目前頁面建立導覽及可辨識的選中狀態。
function nav(){ $('nav').innerHTML=tabs.map(([id,title,icon])=>'<button type="button" data-tab="'+id+'" '+(id===tab?'aria-current="page" class="active"':'')+'><span aria-hidden="true">'+icon+'</span>'+title+'</button>').join(''); }
// 重用卡片、空狀態及表格樣式。
const panel=(title,subtitle,body,cls='')=>'<article class="panel '+cls+'"><header><h2>'+title+'</h2><p>'+subtitle+'</p></header>'+body+'</article>';
const emptyPanel=(text='目前沒有資料')=>'<div class="empty"><strong>'+text+'</strong><span>新增正式紀錄的功能尚未啟用</span></div>';
const table=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
// 以每月實際印刷與淨出庫資料繪製 SVG，並提供數值表。
function trend(v,unit){
 if(!v.hasData)return emptyPanel('尚無印刷或出庫紀錄');
 const w=600,h=190,px=48,py=18,max=Math.max(1,...v.trends.flatMap(t=>[t.printed,t.issued])),x=i=>px+i*(w-px-16)/Math.max(1,v.trends.length-1),y=n=>h-32-n*(h-32-py)/max;
 const path=k=>v.trends.map((t,i)=>(i?'L':'M')+x(i)+' '+y(t[k])).join(' ');
 const grid=[0,.25,.5,.75,1].map(k=>'<line x1="'+px+'" x2="'+(w-16)+'" y1="'+y(max*k)+'" y2="'+y(max*k)+'" stroke="#e5eaf0"/><text x="40" y="'+(y(max*k)+4)+'" text-anchor="end">'+num(Math.round(max*k))+'</text>').join('');
 const points=k=>v.trends.map((t,i)=>'<circle cx="'+x(i)+'" cy="'+y(t[k])+'" r="4" fill="'+(k==='printed'?colors[0]:colors[2])+'"><title>'+esc(t.month+' '+num(t[k])+' '+unit)+'</title></circle>').join('');
 const area=path('printed')+' L'+x(v.trends.length-1)+' '+y(0)+' L'+x(0)+' '+y(0)+'Z';
 return '<div class="legend"><span><i style="--dot:'+colors[0]+'"></i>印刷量</span><span><i style="--dot:'+colors[2]+'"></i>淨出庫量</span><span>'+esc(unit)+'</span></div><svg class="trend" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="各月印刷及出庫趨勢">'+grid+'<path d="'+area+'" fill="#fce8f3"/><path d="'+path('printed')+'" fill="none" stroke="'+colors[0]+'" stroke-width="3" stroke-linejoin="round"/><path d="'+path('issued')+'" fill="none" stroke="'+colors[2]+'" stroke-width="3" stroke-linejoin="round"/>'+points('printed')+points('issued')+v.trends.map((t,i)=>'<text x="'+x(i)+'" y="184" text-anchor="middle">'+Number(t.month.slice(5))+'月</text>').join('')+'</svg><details><summary>查看圖表數值</summary>'+table(['月份','印刷量','淨出庫量'],v.trends.map(t=>[t.month,num(t.printed),num(t.issued)]))+'</details>';
}
// 環形圖僅接受非負的出庫組成；有負值或零總量時顯示空狀態。
function composition(v,unit){
 const positive=v.rows.filter(r=>r.netIssued>0),total=positive.reduce((s,r)=>s+r.netIssued,0);
 if(!total||v.rows.some(r=>r.netIssued<0))return emptyPanel('無可顯示的非負出庫組成');
 let offset=0;const circles=positive.map(r=>{const length=r.netIssued/total*251.3274,c=colors[v.rows.indexOf(r)%colors.length],str='<circle cx="62" cy="62" r="40" fill="none" stroke="'+c+'" stroke-width="18" stroke-dasharray="'+length+' '+(251.3274-length)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 62 62)"/>';offset+=length;return str;}).join('');
 return '<div class="donut-wrap"><svg viewBox="0 0 124 124" role="img" aria-label="淨出庫品項組成"><circle cx="62" cy="62" r="40" fill="none" stroke="#eef1f5" stroke-width="18"/>'+circles+'<text x="62" y="59" class="donut-total" text-anchor="middle">'+num(total)+'</text><text x="62" y="75" text-anchor="middle">'+esc(unit)+'</text></svg><div class="composition">'+positive.map(r=>'<div><i style="--dot:'+colors[v.rows.indexOf(r)%colors.length]+'"></i><span>'+esc(r.product.name)+'</span><strong>'+Math.round(r.netIssued/total*100)+'%</strong></div>').join('')+'</div></div>';
}
// 四個核心指標：案件目前狀態、所選月印刷、淨出庫與期末庫存。
function kpis(v,unit){
 return '<div class="kpis">'+[['進行中案件',v.projects.length?num(v.active):'—','案','pink','目前案件狀態'],['印刷量',v.hasData?num(v.printed):'—',unit,'violet','本月實際印刷'],['淨出庫量',v.hasData?num(v.issued):'—',unit,'blue','本月交付扣退回'],['期末庫存',v.hasData?num(v.stock):'—',unit,'orange','所選月份月底']].map(([label,n,u,c,desc])=>'<article class="metric '+c+'"><span>'+label+'</span><div><strong>'+n+'</strong> <small>'+esc(u)+'</small></div><p>'+desc+'</p></article>').join('')+'</div>';
}
// 案件清單呈現模擬負責人、截止日期與完成率。
function projectRows(v){return v.projects.length?table(['案件名稱','模擬負責人','截止日','完成項目','製作進度'],v.projects.map(p=>[esc(p.title),esc(p.previewOwner||'未指定'),esc(p.dueDate),p.progress.completed+' / '+p.progress.total,'<div class="progress"><progress max="100" value="'+(p.progress.percent??0)+'" aria-label="'+esc(p.title)+'"></progress><strong>'+(p.progress.percent===null?'未配置':p.progress.percent+'%')+'</strong></div>'])):emptyPanel('尚無案件');}
// 近期流水依日期顯示入庫或出庫及對應店家。
function activity(v){return v.activities.length?'<ol class="timeline">'+v.activities.map(e=>'<li><i style="--dot:'+(e.kind==='receipt'?colors[4]:colors[2])+'"></i><div><strong>'+esc(e.product.name)+'</strong><small>'+esc(e.date+' · '+(movementLabels[e.kind]+(e.store?' · '+e.store.name:'')))+'</small></div><b>'+(movementDelta(e)>0?'+':'')+num(movementDelta(e))+' '+esc(e.unit)+'</b></li>').join('')+'</ol>':emptyPanel('尚無庫存異動');}
// 依不同採用店家數、再依淨出庫量排名，不以印刷量取代需求。
function ranking(v){const rows=[...v.rows].sort((a,b)=>b.adoptedStores-a.adoptedStores||b.netIssued-a.netIssued);return rows.length?table(['品項 / 規格','採用店家','採用率','淨出庫','期末庫存'],rows.map(r=>[esc(r.product.name+' · '+r.product.specification),num(r.adoptedStores)+' 家',r.adoptionRate===null?'—':Math.round(r.adoptionRate*100)+'%',num(r.netIssued)+' '+esc(r.unit),num(r.stock)+' '+esc(r.unit)])):emptyPanel('尚無品項資料');}
// 根據目前分頁及篩選條件重新繪製獨立內容區；離開前清理拖曳暫態。
function render(){
 clearDrag();
 const unit=$('unit').value,v=dashboard(data,{month:$('month').value,unit});
 const headings={overview:'美工總覽',projects:'案件進度',templates:'製作項目庫',printing:'印刷管理',stock:'庫存管理',statistics:'需求統計'};
 let body='<div class="section-title"><h2>'+headings[tab]+'</h2><span class="muted">'+(empty?'空資料模式':'展示資料')+'</span></div>';
 if(tab==='overview')body+='<div class="chart-grid">'+panel('印刷與需求趨勢','實際生產與淨交付 · 按月',trend(v,unit))+panel('出庫品項組成','所選月份 · '+esc(unit),composition(v,unit))+'</div>'+kpis(v,unit)+'<div class="bottom-grid">'+panel('近期異動','印刷入庫及店家交付',activity(v))+panel('案件製作進度','目前工作清單完成率',projectRows(v))+'</div>'+panel('店家採用排行','同店不重複計算 · 示範母數',ranking(v));
 if(tab==='projects')body+=projectEditor(data,selected);
 if(tab==='templates')body+=panel('製作項目庫','自訂標準項目；已建立案件的任務快照不會被改寫',templateForm()+templateCards(data));
 if(tab==='printing')body+=printingEditor(data,v,$('month').value,unit);
 if(tab==='stock')body+=stockEditor(data,$('month').value,unit,stockStore);
 // 只在統計頁執行需求分析，不增加其他頁面的運算。
 if(tab==='statistics')body+=demandEditor(data,$('month').value,unit,demandProduct);
 $('content').innerHTML=body;
 document.body.dataset.view=tab;document.body.dataset.unit=unit;document.body.dataset.empty=String(empty);
 document.body.dataset.printed=String(v.printed);document.body.dataset.stock=String(v.stock);
}
// 分頁及篩選操作集中管理；空資料模式不接觸正式儲存。
$('nav').addEventListener('click',e=>{const button=e.target.closest('[data-tab]');if(!button)return;tab=button.dataset.tab;nav();render();$('nav').querySelector('[aria-current=page]').focus();});
$('month').addEventListener('change',render);$('unit').addEventListener('change',render);
$('mode').addEventListener('click',()=>{empty=!empty;data=createPreviewData(empty);selected=data.projects[0]?.id??null;stockStore='all';demandProduct=null;$('mode').textContent=empty?'恢復展示資料':'查看空資料';$('mode').setAttribute('aria-pressed',String(empty));render();});
nav();render();

// 事件委派：重繪後不重新綁定每個任務的監聽器。
const content=$('content');
const focusAction=(action,id)=>()=>[...content.querySelectorAll('[data-action="'+action+'"]')].find(n=>n.dataset.id===id&&!n.disabled)?.focus();
// 案件切換與完成勾選，保留操作焦點。
content.addEventListener('change',e=>{
 const el=e.target;
 // 選擇需求分析品項，維持鍵盤操作焦點。
 if(el.name==='demandProduct'){demandProduct=el.value;render();content.querySelector('[name=demandProduct]')?.focus();return;}
 // 店家篩選只切換明細與領取排行，整體庫存保持不變。
 if(el.name==='stockStore'){stockStore=el.value;render();content.querySelector('[name=stockStore]')?.focus();return;}
 if(el.id==='project-select'){selected=el.value;render();$('project-select')?.focus();announce('已切換案件');return;}
 if(el.dataset.action==='complete')update(()=>commit({type:'complete',id:el.dataset.id,done:el.checked}),el.checked?'已勾選完成':'已取消完成',focusAction('complete',el.dataset.id));
});
// 加入、移除及上下移動任務；提供不使用滑鼠拖曳的替代操作。
content.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;
 const p=current(),id=b.dataset.id,action=b.dataset.action;if(!p)return;
 if(action==='add-template')update(()=>commit({type:'template',id:newId('task'),templateId:id}),'已加入本案',()=>content.querySelector('.task-row:last-of-type input')?.focus());
 if(action==='remove'){
  const i=p.tasks.findIndex(t=>t.id===id),next=p.tasks[i+1]?.id??p.tasks[i-1]?.id;
  update(()=>commit({type:'remove',id}),'已移除製作項目',next?focusAction('complete',next):()=>content.querySelector('[data-form=custom] input')?.focus());
 }
 if(action==='up'||action==='down'){
  const i=p.tasks.findIndex(t=>t.id===id),slot=action==='up'?i-1:i+2;
  update(()=>commit({type:'reorder',ids:reorderAtSlot(p.tasks,id,slot)}),'已更新順序',focusAction('complete',id));
 }
});
// 各表單只更新獨立記憶體資料；印刷與庫存分離。
content.addEventListener('submit',e=>{
 const form=e.target;if(!form.dataset.form)return;e.preventDefault();const v=Object.fromEntries(new FormData(form));
 // 庫存流水異動先驗證，再更新記憶體及統計；不觸及正式資料。
 if(form.dataset.form==='stock-movement')update(()=>{const id=newId('movement');data=recordMovement(data,{...v,id,requestId:'req-'+id},{month:$('month').value,unit:$('unit').value});},'庫存異動已登記');
 // 印刷表單只更新記憶體狀態，不產生庫存交易。
 if(form.dataset.form==='print-product')update(()=>{data=addPrintProduct(data,{id:newId('product'),...v});},'印刷品項已建立');
 if(form.dataset.form==='print-batch')update(()=>{data=addPrintBatch(data,{id:newId('batch'),...v,planned:parsePrintQuantity(v.planned),printed:parsePrintQuantity(v.printed)});},'印刷批次已建立，庫存未變動');
 if(form.dataset.form==='print-actual')update(()=>{data=setPrintedQuantity(data,form.dataset.id,parsePrintQuantity(v.printed));},'實印量已更新，庫存未變動');
 if(form.dataset.form==='case')update(()=>{
  const id=newId('case'),isNew=v.storeId==='__new';
  data=addCase(data,{id,storeId:isNew?newId('store'):v.storeId,title:v.title,date:v.date,dueDate:v.dueDate,...(isNew?{newStoreName:v.newStoreName}:{})});selected=id;
 },'展示案件已建立',()=>$('project-select')?.focus());
 if(form.dataset.form==='custom')update(()=>commit({type:'add',id:newId('task'),title:v.title,category:v.category||'其他'}),'自訂項目已加入',()=>content.querySelector('[data-form=custom] input')?.focus());
 if(form.dataset.form==='template')update(()=>{data=addTemplate(data,{id:newId('template'),title:v.title,category:v.category});},'已新增標準製作項目',()=>content.querySelector('[data-form=template] input')?.focus());
});
// 開始拖曳時記錄案件 ID、版本與來源，避免跨案誤放。
content.addEventListener('dragstart',e=>{
 const source=e.target.closest('[data-drag-kind]'),p=current();
 if(!source||!p||tab!=='projects'||!e.dataTransfer){e.preventDefault();return;}
 drag={projectId:p.id,revision:p.revision,kind:source.dataset.dragKind,id:source.dataset.dragId};
 e.dataTransfer.setData('text/plain',drag.id);e.dataTransfer.effectAllowed=drag.kind==='template'?'copy':'move';
 content.classList.add('dragging');
});
// 拖曳途中只更新放置位置的樣式，不改資料。
content.addEventListener('dragover',e=>{
 const target=e.target.closest('[data-slot]');if(!drag||!target)return;
 e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect=drag.kind==='template'?'copy':'move';
 content.querySelectorAll('.drop-slot.over').forEach(n=>{if(n!==target)n.classList.remove('over');});target.classList.add('over');
});
// 離開插槽時移除提示。
content.addEventListener('dragleave',e=>{const target=e.target.closest('[data-slot]');if(target&&!target.contains(e.relatedTarget))target.classList.remove('over');});
// 放開滑鼠才正式更新排序或新增任務；版本不符拒絕。
content.addEventListener('drop',e=>{
 const target=e.target.closest('[data-slot]');if(!drag||!target)return;e.preventDefault();
 const payload=drag,slot=Number(target.dataset.slot);clearDrag();
 const id=payload.kind==='template'?newId('task'):payload.id;
 update(()=>{data=applyDrop(data,payload,slot,id);},'已更新製作路線',focusAction('complete',id));
});
// 取消拖曳或離開頁面時釋放視覺狀態。
content.addEventListener('dragend',clearDrag);
window.addEventListener('pagehide',clearDrag);
