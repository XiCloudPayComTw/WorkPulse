import {smoothPath,trendDomain,ringSegments} from './chart-geometry.js';
// 獨立美工工作區入口：載入展示資料、案件控制器及印刷介面，不匯入原網站。
import {dashboard,months,units,workspacePeriods} from './data.js';
import {reorderAtSlot} from './projects.js';
import {emptyWorkspace,workspaceDisplayState} from './workspace-state.js';
import {projectEditor,templateCards,templateForm} from './project-ui.js';
import {parsePrintQuantity} from './printing.js';
import {printingEditor} from './printing-ui.js';
import {movementCommand,movementDelta,movementLabels,stockView,quickStockCommand} from './stock.js';
import {demandAnalysis} from './demand.js';
import {createWorkspaceCache} from './workspace-cache.js';
import {stockEditor} from './stock-ui.js';
import {demandEditor} from './demand-ui.js';
// 同一套六頁介面可注入本機模擬或隔離 GAS；不得在此建立模擬伺服器。
export function mountArtworkWorkspace({cloud=false,openSession,actorLabel,newEntityId,today='2026-12-10'}){
// 共用 DOM 查找、文字轉義與數字格式；使用者文字不得直接插入 HTML。
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>v.toLocaleString('zh-TW');
// 頂部六個功能頁及圖表顏色設定。
const tabs=[['overview','美工總覽','◈'],['projects','案件進度','▤'],['templates','製作項目庫','▦'],['printing','印刷管理','▣'],['stock','庫存管理','▥'],['statistics','需求統計','◷']];
const colors=['#d32a82','#7140c6','#087eae','#b9580d','#128264','#5f7295'];
// 展示狀態只存在記憶體；切換空資料或重新開啟會重建。
let data=emptyWorkspace(),tab='overview',empty=false,selected=null,drag=null,serial=0,stockStore='all',demandProduct=null,catalogCategory=null;
let session=null,syncView=null,afterCommit=null,connecting=false,operation=false;
// 每個工作區獨立快取，交易確認或模擬重設時失效；不跨帳號或分頁共享。
const analysisCache=createWorkspaceCache();
const ready=()=>!!session&&session.writesEnabled!==false&&syncView?.status==='ready'&&!syncView.busy&&!operation;
// 展示用識別碼、目前案件、操作訊息及拖曳清理。
const newId=prefix=>cloud?newEntityId(prefix):prefix+'-preview-'+(++serial);
const current=()=>data.projects.find(p=>p.id===selected);
const announce=message=>{$('feedback').textContent=message;};
function clearDrag(){drag=null;$('content').classList.remove('dragging');$('content').querySelectorAll('.drop-slot.over').forEach(n=>n.classList.remove('over'));}
// 所有異動改走同一同步控制器，只有確認快照可更新 data。
// 保存後續焦點及新增案件選擇，結果未確認時保留，明確拒絕即清除。
function syncChanged(v){
 syncView=v;
 if(v.confirmed&&analysisCache.accept(v.confirmed)){data=workspaceDisplayState(v.confirmed,actorLabel);if(!data.projects.some(p=>p.id===selected))selected=data.projects[0]?.id??null;}
 if(v.status==='rejected')afterCommit=null;
 let focus;
 if(v.status==='ready'&&afterCommit&&!v.pending&&!operation){
  if(afterCommit.selected&&data.projects.some(p=>p.id===afterCommit.selected))selected=afterCommit.selected;
  focus=afterCommit.focus;afterCommit=null;
 }
 render();if(focus)focus();
 $('sync-message').textContent=v.message;
 $('sync-revision').textContent=String(v.confirmed?.revision??'—');
 $('sync-request').textContent=v.pending?.requestId??v.rejected?.request.requestId??'—';
 $('sync-events').textContent=String(cloud?(v.confirmed?.revision??'—'):(session?.eventCount()??0));
 if(cloud)$('sync-command').textContent=v.pending?JSON.stringify(v.pending.command,null,2):'—';
 $('sync-retry').disabled=v.busy||operation||v.status!=='uncertain';
 $('sync-refresh').disabled=v.busy||operation||!!v.pending;
 $('sync-fault').disabled=cloud||!ready();$('sync-other').disabled=cloud||!ready()||empty;
 $('mode').disabled=cloud||v.busy||!!v.pending;
 document.body.dataset.syncStatus=v.status;document.body.dataset.syncRevision=String(v.confirmed?.revision??'');
 document.body.dataset.syncPending=v.pending?.requestId??'';
}
function startSession(){
 afterCommit=null;analysisCache.reset();data=emptyWorkspace();selected=null;stockStore='all';demandProduct=null;
 session=openSession({empty,onChange:syncChanged});session.client.refresh();
}
// 雲端入口只在主動連線後開啟，無本機種子、無自動重送、無回退模擬模式。
async function connectCloud(){
 if(connecting||session)return;connecting=true;$('connect').disabled=true;
 try{
  session=await openSession({onChange:syncChanged});
  $('write-mode').textContent=session.writesEnabled?'隔離寫入已啟用':'僅讀取模式（可核對原請求）';
  syncChanged(session.client.view());
  if(!session.client.view().pending)await cloudAction(()=>session.client.refresh());
 }catch(error){session=null;syncView=null;analysisCache.reset();data=emptyWorkspace();$('sync-message').textContent='無法建立隔離連線；請核對設定及瀏覽器能力，勿清除待確認日誌。';$('connect').disabled=false;render();}
 finally{connecting=false;}
}
// 鎖取得前先封鎖新操作；所有 RPC 失敗保留日誌，不透過重設跳過。
async function cloudAction(fn){
 if(operation||!session)return;
 operation=true;syncChanged(session.client.view());
 try{return await fn();}catch(error){afterCommit=null;announce(error.message+'；請核對待確認交易。');}
 finally{operation=false;syncChanged(session.client.view());}
}
function submitCommand(make,focus,selectAfter){
 if(!ready()){render();return;}
 try{
  const command=make();if(!command)return;
  afterCommit={focus,selected:selectAfter};
  if(cloud){cloudAction(()=>session.client.submit(command));return;}
  session.fault($('sync-fault').value);$('sync-fault').value='normal';
  session.client.submit(command).catch(e=>{afterCommit=null;announce(e.message);});
 }catch(e){afterCommit=null;render();announce(e.message);}
}
function taskCommand(command){const p=current();if(!p)throw Error('請先選擇案件');const {type,...fields}=command;return {type:'task.'+(type==='template'?'add':type),projectId:p.id,revision:p.revision,...fields};}
// 初始化月份與計量單位，避免不同單位混加。
if(cloud)$('month').value=today.slice(0,7);
else{$('month').innerHTML=months.map(m=>'<option value="'+m+'">'+m.replace('-',' 年 ')+' 月</option>').join('');$('month').value=months.at(-1);}$('unit').innerHTML=units.map(u=>'<option>'+u+'</option>').join('');
// 依目前頁面建立導覽及可辨識的選中狀態。
function nav(){ $('nav').innerHTML=tabs.map(([id,title,icon])=>'<button type="button" data-tab="'+id+'" '+(id===tab?'aria-current="page" class="active"':'')+'><span aria-hidden="true">'+icon+'</span>'+title+'</button>').join(''); }
// 重用卡片、空狀態及表格樣式。
const panel=(title,subtitle,body,cls='')=>'<article class="panel '+cls+'"><header><h2>'+title+'</h2><p>'+subtitle+'</p></header>'+body+'</article>';
const emptyPanel=(text='目前沒有資料')=>'<div class="empty"><strong>'+text+'</strong><span>'+(cloud?'請先取得確認資料，僅可新增虛構測試紀錄':'新增正式紀錄的功能尚未啟用')+'</span></div>';
const table=(headers,rows)=>'<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
// 以每月實際印刷與淨出庫資料繪製 SVG，並提供數值表。
function trend(v,unit){
 if(!v.hasData||!v.trends.length)return emptyPanel('尚無印刷或出庫紀錄');
 const width=640,height=238,left=55,right=22,top=22,bottom=202;
 const {min,max}=trendDomain(v.trends.flatMap(t=>[t.printed,t.issued]));
 const x=i=>left+i*(width-left-right)/Math.max(1,v.trends.length-1),y=n=>bottom-(n-min)/(max-min)*(bottom-top);
 const points=k=>v.trends.map((t,i)=>[x(i),y(t[k])]);
 const path=k=>smoothPath(points(k));
 const grid=Array.from({length:5},(_,i)=>min+(max-min)*i/4).map(n=>'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(n)+'" y2="'+y(n)+'" class="wp-chart-grid"/><text x="46" y="'+(y(n)+4)+'" text-anchor="end">'+num(Math.round(n))+'</text>').join('');
 const series=[['printed','印刷量','#d32a82','#f387bd'],['issued','淨出庫量','#087eae','#55c6df']];
 const defs=series.map(([k,label,dark,light])=>'<linearGradient id="trend-line-'+k+'" x1="0%" x2="100%"><stop stop-color="'+dark+'"/><stop offset="1" stop-color="'+light+'"/></linearGradient><linearGradient id="trend-area-'+k+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+dark+'" stop-opacity=".22"/><stop offset="1" stop-color="'+light+'" stop-opacity=".015"/></linearGradient>').join('');
 const fills=series.map(([k])=>'<path class="wp-chart-area" d="'+path(k)+' L'+x(v.trends.length-1)+' '+y(0)+' L'+x(0)+' '+y(0)+'Z" fill="url(#trend-area-'+k+')"/>').join('');
 const lines=series.map(([k,label,dark])=>'<path class="wp-chart-line" pathLength="100" d="'+path(k)+'" fill="none" stroke="url(#trend-line-'+k+')" stroke-width="3.8" stroke-linecap="round"/>'+v.trends.map((t,i)=>'<g class="wp-chart-point" tabindex="0" role="img" aria-label="'+esc(t.month+' '+label+' '+num(t[k])+' '+unit)+'"><circle class="wp-chart-halo" cx="'+x(i)+'" cy="'+y(t[k])+'" r="9" fill="'+dark+'" opacity=".14"/><circle cx="'+x(i)+'" cy="'+y(t[k])+'" r="4.6" fill="white" stroke="'+dark+'" stroke-width="2.8"/><title>'+esc(t.month+' '+label+' '+num(t[k])+' '+unit)+'</title></g>').join('')).join('');
 return '<div class="legend"><span><i style="--dot:'+colors[0]+'"></i>印刷量</span><span><i style="--dot:'+colors[2]+'"></i>淨出庫量</span><span>'+esc(unit)+'</span></div><svg class="trend wp-polished-chart" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="各月印刷及出庫趨勢"><defs>'+defs+'</defs>'+grid+'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#a7b5c8"/>'+fills+lines+v.trends.map((t,i)=>'<text x="'+x(i)+'" y="226" text-anchor="middle">'+Number(t.month.slice(5))+'月</text>').join('')+'</svg><details><summary>查看圖表數值</summary>'+table(['月份','印刷量','淨出庫量'],v.trends.map(t=>[t.month,num(t.printed),num(t.issued)]))+'</details>';
}
// Preserve raw totals and exact segment proportions; small visual gaps never change legend values.
function composition(v,unit){
 const positive=v.rows.filter(r=>r.netIssued>0),total=positive.reduce((s,r)=>s+r.netIssued,0);
 if(!total||v.rows.some(r=>r.netIssued<0))return emptyPanel('無可顯示的非負出庫組成');
 const segments=ringSegments(positive.map(r=>r.netIssued)),defs=segments.map(s=>{const color=colors[v.rows.indexOf(positive[s.index])%colors.length];return '<linearGradient id="donut-color-'+s.index+'" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="'+color+'"/><stop offset="1" stop-color="'+color+'" stop-opacity=".7"/></linearGradient>';}).join('');
 const circles=segments.map(s=>{const r=positive[s.index];return '<circle class="wp-ring-segment" tabindex="0" role="img" aria-label="'+esc(r.product.name+' '+num(r.netIssued)+' '+unit)+'" cx="74" cy="74" r="49" fill="none" stroke="url(#donut-color-'+s.index+')" stroke-width="19" stroke-linecap="butt" stroke-dasharray="'+s.length+' '+(s.full-s.length)+'" stroke-dashoffset="'+s.offset+'" transform="rotate(-90 74 74)"><title>'+esc(r.product.name+' · '+num(r.netIssued)+' '+unit)+'</title></circle>';}).join('');
 return '<div class="donut-wrap wp-polished-ring"><svg viewBox="0 0 148 148" role="img" aria-label="淨出庫品項組成"><defs>'+defs+'</defs><circle cx="74" cy="74" r="49" fill="none" stroke="#edf1f7" stroke-width="19"/><g class="wp-ring-reveal">'+circles+'</g><text x="74" y="72" class="donut-total" text-anchor="middle">'+num(total)+'</text><text x="74" y="88" text-anchor="middle">'+esc(unit)+'</text></svg><div class="composition">'+positive.map(r=>'<div><i style="--dot:'+colors[v.rows.indexOf(r)%colors.length]+'"></i><span>'+esc(r.product.name)+'</span><strong title="'+esc(num(r.netIssued)+' '+unit)+'">'+Math.round(r.netIssued/total*100)+'%</strong></div>').join('')+'</div></div>';
}
// 四個核心指標：案件目前狀態、所選月印刷、淨出庫與期末庫存。
function kpis(v,unit){
 return '<div class="kpis">'+[['進行中案件',v.projects.length?num(v.active):'—','案','pink','目前案件狀態'],['印刷量',v.hasData?num(v.printed):'—',unit,'violet','本月實際印刷'],['淨出庫量',v.hasData?num(v.issued):'—',unit,'blue','本月交付扣退回'],['期末庫存',v.hasData?num(v.stock):'—',unit,'orange','所選月份月底']].map(([label,n,u,c,desc])=>'<article class="metric '+c+'"><span>'+label+'</span><div><strong>'+n+'</strong> <small>'+esc(u)+'</small></div><p>'+desc+'</p></article>').join('')+'</div>';
}
// 案件清單呈現模擬負責人、截止日期與完成率。
function projectRows(v){return v.projects.length?table(['案件名稱',cloud?'建立人':'模擬建立人','截止日','完成項目','製作進度'],v.projects.map(p=>[esc(p.title),esc(p.previewOwner||'未指定'),esc(p.dueDate),p.progress.completed+' / '+p.progress.total,'<div class="progress"><progress max="100" value="'+(p.progress.percent??0)+'" aria-label="'+esc(p.title)+'"></progress><strong>'+(p.progress.percent===null?'未配置':p.progress.percent+'%')+'</strong></div>'])):emptyPanel('尚無案件');}
// 近期流水依日期顯示入庫或出庫及對應店家。
function activity(v){return v.activities.length?'<ol class="timeline">'+v.activities.map(e=>'<li><i style="--dot:'+(e.kind==='receipt'?colors[4]:colors[2])+'"></i><div><strong>'+esc(e.product.name)+'</strong><small>'+esc(e.date+' · '+(movementLabels[e.kind]+(e.store?' · '+e.store.name:'')))+'</small></div><b>'+(movementDelta(e)>0?'+':'')+num(movementDelta(e))+' '+esc(e.unit)+'</b></li>').join('')+'</ol>':emptyPanel('尚無庫存異動');}
// 依不同採用店家數、再依淨出庫量排名，不以印刷量取代需求。
function ranking(v){const rows=[...v.rows].sort((a,b)=>b.adoptedStores-a.adoptedStores||b.netIssued-a.netIssued);return rows.length?table(['品項 / 規格','採用店家','採用率','淨出庫','期末庫存'],rows.map(r=>[esc(r.product.name+' · '+r.product.specification),num(r.adoptedStores)+' 家',r.adoptionRate===null?'—':Math.round(r.adoptionRate*100)+'%',num(r.netIssued)+' '+esc(r.unit),num(r.stock)+' '+esc(r.unit)])):emptyPanel('尚無品項資料');}
// 根據目前分頁及篩選條件重新繪製獨立內容區；離開前清理拖曳暫態。
function render(){
 clearDrag();
 const unit=$('unit').value,month=$('month').value;
 if(cloud){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||Number(month.slice(0,4))<1001){$('month').value=today.slice(0,7);return render();}data={...data,periods:workspacePeriods(month),cloud:true};}
 // 所有頁共用目前月份的總覽數字；切換頁籤不必反覆完整重播。
 const v=analysisCache.read('dashboard',[month,unit],()=>dashboard(data,{month,unit}));
 const headings={overview:'美工總覽',projects:'案件進度',templates:'製作項目庫',printing:'印刷管理',stock:'庫存管理',statistics:'需求統計'};
 let body='<div class="section-title"><h2>'+headings[tab]+'</h2><span class="muted">'+(cloud?(syncView?.confirmed?'隔離雲端確認資料':'尚未取得確認資料'):(empty?'空資料模式':'展示資料'))+'</span></div>';
 if(tab==='overview')body+='<div class="chart-grid">'+panel('印刷與需求趨勢','實際生產與淨交付 · 按月',trend(v,unit))+panel('出庫品項組成','所選月份 · '+esc(unit),composition(v,unit))+'</div>'+kpis(v,unit)+'<div class="bottom-grid">'+panel('近期異動','印刷入庫及店家交付',activity(v))+'<div class="overview-right-stack">'+panel('案件製作進度','目前工作清單完成率',projectRows(v))+panel('店家採用排行',cloud?'同店不重複計算 · 目前測試店家母數':'同店不重複計算 · 示範母數',ranking(v))+'</div></div>';
 if(tab==='projects')body+=projectEditor(data,selected,cloud?today:'2026-12-10',catalogCategory);
 if(tab==='templates')body+=panel('製作項目庫','自訂標準項目；已建立案件的任務快照不會被改寫','<details class="catalog-add"><summary>＋ 新增標準製作項目</summary>'+templateForm()+'</details>'+templateCards(data,null,catalogCategory));
 if(tab==='printing')body+=printingEditor(data,v,$('month').value,unit);
 if(tab==='stock')body+=stockEditor(data,month,unit,stockStore,analysisCache.read('stock',[month,unit,stockStore],()=>stockView(data,{month,unit,storeId:stockStore})));
 // 只在統計頁執行需求分析，不增加其他頁面的運算。
 if(tab==='statistics')body+=demandEditor(data,month,unit,demandProduct,analysisCache.read('demand',[month,unit],()=>demandAnalysis(data,{month,unit})));
 const prior=tab==='projects'?new Map([...$('content').querySelectorAll('[data-task-id]')].map(n=>[n.dataset.taskId,n.getBoundingClientRect().top])):new Map();
 $('content').innerHTML=body;
 if(prior.size&&typeof matchMedia==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){for(const row of $('content').querySelectorAll('[data-task-id]')){const y=prior.get(row.dataset.taskId);if(y===undefined)continue;const delta=y-row.getBoundingClientRect().top;if(Math.abs(delta)>1)row.animate?.([{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],{duration:380,easing:'cubic-bezier(.2,1.35,.4,1)'});}}
 // 保留可閱讀的資料及導覽，僅封鎖所有會修改資料的控件與拖曳。
 if(!ready()){
  $('content').querySelectorAll('form input,form select,form button,[data-action]').forEach(n=>{n.disabled=true;});
  $('content').querySelectorAll('[draggable=true]').forEach(n=>{n.draggable=false;});
 }
 document.body.dataset.view=tab;document.body.dataset.unit=unit;document.body.dataset.empty=String(empty);
 document.body.dataset.printed=String(v.printed);document.body.dataset.stock=String(v.stock);
 // 僅公開無個資的運算計數，供 Chromium 回歸探針核對；不增加定時器或監聽器。
 const metrics=analysisCache.metrics();document.body.dataset.analysisCounts=JSON.stringify(metrics);
}
// Category changes are presentation only; keep task drag state and business snapshot untouched.
$('content').addEventListener('click',e=>{const button=e.target.closest('[data-catalog-category]');if(!button)return;catalogCategory=button.dataset.catalogCategory;for(const n of $('content').querySelectorAll('[data-catalog-category]'))n.setAttribute('aria-pressed',String(n.dataset.catalogCategory===catalogCategory));for(const n of $('content').querySelectorAll('[data-catalog-group]'))n.hidden=n.dataset.catalogGroup!==catalogCategory;});
// 分頁及篩選操作集中管理；空資料模式不接觸正式儲存。
$('nav').addEventListener('click',e=>{const button=e.target.closest('[data-tab]');if(!button)return;tab=button.dataset.tab;nav();render();$('nav').querySelector('[aria-current=page]').focus();});
$('month').addEventListener('change',render);$('unit').addEventListener('change',render);
$('mode').addEventListener('click',()=>{if(cloud||syncView?.busy||syncView?.pending)return;empty=!empty;$('mode').textContent=empty?'恢復展示資料':'查看空資料';$('mode').setAttribute('aria-pressed',String(empty));startSession();});
$('sync-refresh').addEventListener('click',()=>cloud?cloudAction(()=>session.client.refresh()):session.client.refresh());
$('sync-retry').addEventListener('click',()=>cloud?cloudAction(()=>session.client.retry()):session.client.retry());
$('sync-other').addEventListener('click',()=>{if(cloud||!ready())return;try{session.otherIssue();$('sync-events').textContent=String(session.eventCount());$('sync-message').textContent='模擬人員 B 已出庫 1 張；請測試版本衝突或重新讀取。';}catch(e){announce(e.message);}});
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
 if(el.dataset.action==='complete')submitCommand(()=>taskCommand({type:'complete',id:el.dataset.id,done:el.checked}),focusAction('complete',el.dataset.id));
});
// 加入、移除及上下移動任務；提供不使用滑鼠拖曳的替代操作。
content.addEventListener('click',e=>{
 const b=e.target.closest('button[data-action]');if(!b||b.disabled||!ready())return;
 const p=current(),id=b.dataset.id,action=b.dataset.action;if(!p)return;
 if(action==='add-template'){const taskId=newId('task');submitCommand(()=>taskCommand({type:'template',id:taskId,templateId:id}),focusAction('complete',taskId));}
 if(action==='remove'){
  const i=p.tasks.findIndex(t=>t.id===id),next=p.tasks[i+1]?.id??p.tasks[i-1]?.id;
  submitCommand(()=>taskCommand({type:'remove',id}),next?focusAction('complete',next):()=>content.querySelector('[data-form=custom] input')?.focus());
 }
 if(action==='up'||action==='down'){
  const i=p.tasks.findIndex(t=>t.id===id),slot=action==='up'?i-1:i+2;
  submitCommand(()=>taskCommand({type:'reorder',ids:reorderAtSlot(p.tasks,id,slot)}),focusAction('complete',id));
 }
});
// 表單只產生白名單命令；實際資料與稽核皆由模擬伺服器回傳。
content.addEventListener('submit',e=>{
 const form=e.target;if(!form.dataset.form)return;e.preventDefault();if(!ready())return;const v=Object.fromEntries(new FormData(form));
 if(form.dataset.form==='stock-quick'&&globalThis.WP_PREVIEW_CATALOG&&!cloud)submitCommand(()=>quickStockCommand(data,{id:newId('movement'),productId:form.dataset.id,mode:e.submitter?.value||'set',target:v.target,operator:actorLabel},{month:$('month').value,unit:$('unit').value}));
 if(form.dataset.form==='stock-movement')submitCommand(()=>movementCommand(data,{...v,operator:actorLabel,id:newId('movement')},{month:$('month').value,unit:$('unit').value}));
 if(form.dataset.form==='print-product')submitCommand(()=>({type:'product.add',id:newId('product'),...v}));
 if(form.dataset.form==='print-batch')submitCommand(()=>({type:'batch.add',id:newId('batch'),...v,planned:parsePrintQuantity(v.planned),printed:parsePrintQuantity(v.printed)}));
 if(form.dataset.form==='print-actual')submitCommand(()=>({type:'batch.printed',id:form.dataset.id,printed:parsePrintQuantity(v.printed)}));
 if(form.dataset.form==='case'){
  const id=newId('case'),isNew=v.storeId==='__new';
  submitCommand(()=>({type:'project.add',id,storeId:isNew?newId('store'):v.storeId,title:v.title,date:v.date,dueDate:v.dueDate||null,...(isNew?{newStoreName:v.newStoreName}:{})}),()=>$('project-select')?.focus(),id);
 }
 if(form.dataset.form==='custom')submitCommand(()=>taskCommand({type:'add',id:newId('task'),title:v.title,category:v.category||'其他'}),()=>content.querySelector('[data-form=custom] input')?.focus());
 if(form.dataset.form==='template')submitCommand(()=>({type:'template.add',id:newId('template'),title:v.title,category:v.category}),()=>content.querySelector('[data-form=template] input')?.focus());
});
// 開始拖曳時記錄案件 ID、版本與來源，避免跨案誤放。
content.addEventListener('dragstart',e=>{
 const source=e.target.closest('[data-drag-kind]'),p=current();
 if(!source||!p||!ready()||tab!=='projects'||!e.dataTransfer){e.preventDefault();return;}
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
 submitCommand(()=>{
  const p=current();if(!p||p.id!==payload.projectId||p.revision!==payload.revision)throw Error('案件已更新，請重新拖曳');
  if(payload.kind==='template')return taskCommand({type:'template',id,templateId:payload.id,index:slot});
  const ids=reorderAtSlot(p.tasks,id,slot);if(ids.every((x,i)=>x===p.tasks[i].id))return null;
  return taskCommand({type:'reorder',ids});
 },focusAction('complete',id));
});
// 取消拖曳或離開頁面時釋放視覺狀態。
content.addEventListener('dragend',clearDrag);
window.addEventListener('pagehide',clearDrag);

// 僅在待確認時警告離頁；展示重新開啟即重設，尚未提供跨重開交易恢復。
window.addEventListener('beforeunload',e=>{if(syncView?.pending){e.preventDefault();e.returnValue='';}});
if(cloud){$('connect').addEventListener('click',connectCloud);$('sync-refresh').disabled=true;$('sync-retry').disabled=true;}else startSession();
}
