// Formal read-only six-tab workspace. No preview state, fake data, local persistence or write controls.
import {esc} from '../../shared/utils.js';
import {cloudCall} from '../../services/cloud.js';
import {replayInventory} from './inventory.js';
const designTabs=[['overview','美工總覽'],['projects','案件進度'],['templates','製作項目庫'],['printing','印刷管理'],['stock','庫存管理'],['statistics','需求統計']];
export const DESIGN_NAV=Object.freeze({id:'design',label:'美工',symbol:'list'});
export function designRouteAllowed({unified,ready,owner,role,fixed,company,capabilities}){
 return unified===true&&ready===true&&(owner===true&&role==='admin'||fixed===true&&role==='guest'&&company==='jie'&&Array.isArray(capabilities)&&capabilities.includes('design.read'));
}
function designSnapshot(result,scope){
 if(result?.scope!==scope||result.companyId!=='jie'||!Number.isSafeInteger(result.revision)||result.revision<0||!result.state||['stores','templates','projects','products','batches','entries'].some(k=>!Array.isArray(result.state[k])))throw Error('美工確認資料格式不符');
 const s=result.state;
 // Derive inventory from confirmed ledger, never trust a client-provided balance.
 const stock=replayInventory(s).stock;
 return {revision:result.revision,state:s,stock};
}
export function createDesignPage({call=cloudCall}={}){
 let generation=0,busy=false,tab='overview',data=null,error='',writesEnabled=false;
 function reset(){generation++;busy=false;tab='overview';data=null;error='';writesEnabled=false;}
 function select(next){if(designTabs.some(([k])=>k===next))tab=next;}
 async function refresh(){
  if(busy)return false;
  const seq=++generation;busy=true;data=null;error='';writesEnabled=false;
  try{
   const cap=await call('wpDesignAccess',{action:'status',companyId:'jie'});
   if(seq!==generation)return false;
   if(cap?.companyId!=='jie'||!/^([a-f0-9]{64})$/.test(cap.scope||'')||typeof cap.writesEnabled!=='boolean')throw Error('美工正式範圍不符');
   const result=await call('wpDesignAccess',{action:'read',companyId:'jie',scope:cap.scope});
   if(seq!==generation)return false;
   data=designSnapshot(result,cap.scope);writesEnabled=cap.writesEnabled;return true;
  }catch(e){if(seq===generation){data=null;error=e.message||'美工資料未確認';}return false;}
  finally{if(seq===generation)busy=false;}
 }
 function render(){
  const h=esc,disabled=busy?' disabled':'';
  const table=(headers,rows)=>rows.length?'<div style="overflow-x:auto"><table class="data-table"><thead><tr>'+headers.map(x=>'<th scope="col">'+h(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+h(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="small muted">目前沒有正式資料。</p>';
  let out='<section class="soft-card card-pad-lg section-space" data-wp-design><div class="card-head"><div><h2 class="card-title">美工管理</h2><p class="card-sub">潔而樂 · 正式雲端資料</p></div><button type="button" class="soft-button primary" data-action="design-refresh"'+disabled+'>'+(busy?'讀取中…':'重新讀取')+'</button></div>'+
  '<div class="row" style="flex-wrap:wrap" role="group" aria-label="美工功能">'+designTabs.map(([k,label])=>'<button type="button" class="soft-button'+(tab===k?' primary':'')+'" data-action="design-tab" data-tab="'+k+'" aria-pressed="'+String(tab===k)+'">'+h(label)+'</button>').join('')+'</div>'+
  (error?'<p role="alert">'+h(error)+'</p>':'')+
  (!data?'<p role="status" class="small muted">'+(busy?'正在核對正式資料…':'尚未取得正式資料，請先按重新讀取。')+'</p>':'<p class="small muted" role="status">確認版本 '+data.revision+' · '+(writesEnabled?'後端有編輯授權，本站交易操作尚未開放':'唯讀模式')+'</p>');
  if(!data)return out+'</section>';
  const s=data.state,product=id=>s.products.find(p=>p.id===id),store=id=>s.stores.find(p=>p.id===id)?.name||'—';
  const stocks=()=>s.products.map(p=>[p.sku,p.name,p.specification,p.unit,data.stock.get(p.id)??0]);
  const projectRows=()=>s.projects.map(p=>[p.title,store(p.storeId),p.date,p.dueDate??'—',p.tasks.filter(t=>t.done).length+' / '+p.tasks.length]);
  if(tab==='overview')out+='<div class="stats-grid section-space">'+[['店家',s.stores.length],['案件',s.projects.length],['品項',s.products.length],['庫存異動',s.entries.length]].map(([label,n])=>'<div class="soft-card stat-card"><span class="surface-label">'+h(label)+'</span><div class="stat-number">'+n+'</div></div>').join('')+'</div>'+table(['案件','店家','成立日','截止日','已完成'],projectRows());
  if(tab==='projects')out+=s.projects.length?s.projects.map(p=>'<details class="soft-card card-pad-lg section-space"><summary>'+h(p.title)+' · '+h(store(p.storeId))+' · '+p.tasks.filter(t=>t.done).length+'/'+p.tasks.length+'</summary><p class="small">'+h(p.date)+' — '+h(p.dueDate??'未設定截止日')+'</p>'+table(['項目','類別','必要','狀態'],p.tasks.map(t=>[t.title,t.category,t.required?'是':'否',t.done?'完成':'待處理']))+'</details>').join(''):'<p class="small muted">尚無正式案件。</p>';
  if(tab==='templates')out+=table(['製作項目','類別'],s.templates.map(t=>[t.title,t.category]));
  if(tab==='printing')out+=table(['品項','日期','計畫量','實印量','單位','廠商'],s.batches.map(b=>[product(b.productId)?.name,b.date,b.planned,b.printed,product(b.productId)?.unit,b.vendor??'—']));
  if(tab==='stock')out+=table(['SKU','品項','規格','單位','現有庫存'],stocks())+'<h3 class="card-title section-space">最近 100 筆流水</h3>'+table(['日期','品項','類型','數量','單位','店家','登記人'],s.entries.slice(-100).reverse().map(e=>[e.date,product(e.productId)?.name,({opening:'期初',receipt:'入庫',issue:'出庫',return:'退回',scrap:'報廢',adjustment:'調整'})[e.kind]||e.kind,e.quantity,e.unit,store(e.storeId),e.operator??'—']));
  if(tab==='statistics'){
   const rows=s.products.map(p=>{const es=s.entries.filter(e=>e.productId===p.id),issued=es.filter(e=>e.kind==='issue'||e.kind==='return').reduce((n,e)=>n+(e.kind==='issue'?e.quantity:-e.quantity),0),stores=new Map();for(const e of es)if(e.kind==='issue'||e.kind==='return')stores.set(e.storeId,(stores.get(e.storeId)||0)+(e.kind==='issue'?e.quantity:-e.quantity));return [p.sku,p.name,p.unit,s.batches.filter(b=>b.productId===p.id).reduce((n,b)=>n+b.printed,0),issued,[...stores.values()].filter(n=>n>0).length,data.stock.get(p.id)??0];});
   out+='<p class="small muted">累計至目前確認版本，按品項與單位分開統計，不混加不同單位。</p>'+table(['SKU','品項','單位','累計實印','累計淨出庫','採用店家','現有庫存'],rows);
  }
  return out+'</section>';
 }
 return {reset,select,refresh,render};
}
