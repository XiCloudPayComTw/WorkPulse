import {mobileSkeleton} from '../../app/mobile-workflow.js';
// Formal six-tab workspace. Only server-staged transactions; no preview seeds or local business-data persistence.
import {esc} from '../../shared/utils.js';
import {cloudCall} from '../../services/cloud.js';
import {replayInventory} from './inventory.js';
import {designProjectView,designStockView,designTemplateView} from './production-views.js';
import {DESIGN_CATALOG} from './catalog.js';
const designTabs=[['overview','美工總覽'],['projects','案件進度'],['templates','製作項目庫'],['printing','印刷管理'],['stock','庫存管理'],['statistics','需求統計']];
export const DESIGN_NAV=Object.freeze({id:'design',label:'美工',symbol:'palette'});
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
// Only the server stores pending commands. No browser persistence.
export function createDesignPage({call=cloudCall,newId=()=>globalThis.crypto.randomUUID()}={}){
 let generation=0,busy=false,tab='overview',data=null,error='',writesEnabled=false,scope='',pending=null,message='',projectId='',capture=false;
 function reset(){generation++;busy=false;tab='overview';data=null;error='';writesEnabled=false;scope='';pending=null;message='';projectId='';capture=false;}
 function select(next){if(designTabs.some(([k])=>k===next)){tab=next;capture=false;}}
 function selectProject(id){if(data?.state.projects.some(p=>p.id===id)){projectId=id;capture=false;}}
 function toggleCapture(){if(data&&tab==='projects'&&!busy)capture=!capture;}
 function verifyPending(result){
  if(result?.companyId!=='jie'||result.scope!==scope||!Object.hasOwn(result,'pending'))throw Error('待確認交易範圍不符');
  const p=result.pending;if(p===null)return null;
  if(!p||!(/^[a-f0-9]{32}$/.test(p.intentId))||!Number.isSafeInteger(p.createdAt)||p.createdAt<1||
    p.input?.companyId!=='jie'||!(/^[A-Za-z0-9_-]{12,120}$/.test(p.input.requestId))||!Number.isSafeInteger(p.input.expectedRevision)||p.input.expectedRevision<0||typeof p.input.command?.type!=='string'||
    p.receipt?.requestId!==p.input.requestId||!Number.isSafeInteger(p.receipt.revision)||p.receipt.revision<p.input.expectedRevision||!['committed','uncommitted'].includes(p.receipt.state)||
    (p.receipt.state==='committed'?(p.receipt.committedRevision!==p.input.expectedRevision+1||p.receipt.revision<p.receipt.committedRevision):p.receipt.committedRevision!==null))throw Error('待確認交易回應異常');
  return p;
 }
 const sameInput=(a,b)=>{const stable=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);return stable(a)===stable(b);};
 const decode=result=>typeof result==='string'?JSON.parse(result):result;
 const rpc=async(action,fields={})=>decode(await call('wpDesignAccess',{action,companyId:'jie',scope,...fields,format:'json-v1'}));
 async function load(seq){
  const result=decode(await call('wpDesignAccess',{action:'workspace',companyId:'jie',format:'json-v1'}));
  if(seq!==generation)return false;
  if(result?.companyId!=='jie'||!(/^[a-f0-9]{64}$/.test(result.scope||''))||typeof result.writesEnabled!=='boolean')throw Error('美工正式範圍不符');
  if(scope&&scope!==result.scope)throw Error('正式資料範圍已變更');
  scope=result.scope;
  const p=verifyPending(result),next=designSnapshot(result,scope);
  if(p&&next.revision!==p.receipt.revision)throw Error('美工流水與待確認交易版本不一致');
  pending=p;data=next;writesEnabled=result.writesEnabled;return true;
 }
 async function run(fn){
  if(busy)return false;
  const seq=++generation;busy=true;error='';message='';
  try{return await fn(seq);}
  catch(e){if(seq===generation){data=null;pending=null;scope='';writesEnabled=false;const reason=String(e.message||'');error=reason.includes('美工正式服務尚未啟用')?'美工尚未開通。請聯絡管理員，完成設定後即可使用。':reason.includes('美工正式資料庫尚未設定')||reason.includes('美工正式流水表範圍或格式不符')?'美工資料庫設定尚未驗證，請聯絡管理員；目前不會寫入任何資料。':(reason||'美工操作未確認')+'；請重新讀取核對伺服器待確認交易，勿重新建立。';}return false;}
  finally{if(seq===generation)busy=false;}
 }
 const refresh=()=>run(async seq=>{data=null;pending=null;writesEnabled=false;return load(seq);});
 const canPrepare=()=>!busy&&!!data&&writesEnabled&&!pending&&!!scope;
 async function prepare(command){
  if(!canPrepare())return false;
  return run(async seq=>{
   const input={companyId:'jie',expectedRevision:data.revision,requestId:newId(),command};
   const response=await rpc('prepare',{input});if(seq!==generation)return false;
   const p=verifyPending(response);
   if(!p||!sameInput(p.input,input))throw Error('原交易內容未確認');
   pending=p;message='已保存待確認命令，尚未提交。請核對後再正式提交。';return true;
  });
 }
 async function commit(){
  if(busy||!data||!writesEnabled||!pending||pending.receipt.state!=='uncommitted'||pending.receipt.revision!==pending.input.expectedRevision||data.revision!==pending.input.expectedRevision)return false;
  return run(async seq=>{
   const p=pending,result=await rpc('execute',{intentId:p.intentId});
   if(seq!==generation)return false;
   if(result?.scope!==scope||result.requestId!==p.input.requestId)throw Error('交易回應未確認');
   if(result.kind==='committed'){
    if(result.committedRevision!==p.input.expectedRevision+1||typeof result.deduplicated!=='boolean')throw Error('交易提交版本未確認');
    designSnapshot(result,scope);
   }else if(result.kind!=='rejected'||!['conflict','invalid','denied'].includes(result.code))throw Error('交易回應未確認');
   const ok=await load(seq);if(!ok)return false;
   if(result.kind==='committed'&&(!pending||pending.intentId!==p.intentId||pending.receipt.state!=='committed'))throw Error('提交後待確認紀錄已變更，請重新核對');
   message=result.kind==='committed'?'正式交易已入帳，請確認紀錄。':'交易未提交（'+result.code+'），請核對後取消原交易。';
   return true;
  });
 }
 async function resolve(){
  if(busy||!data||!pending)return false;
  return run(async seq=>{
   const p=pending,decision=p.receipt.state==='committed'?'ack-committed':'discard-uncommitted';
   const r=await rpc('resolve',{intentId:p.intentId,requestId:p.input.requestId,decision});
   if(seq!==generation)return false;
   if(r?.companyId!=='jie'||r.scope!==scope||r.resolved?.requestId!==p.input.requestId||r.resolved.state!==p.receipt.state||r.resolved.committedRevision!==p.receipt.committedRevision)throw Error('交易核對結果未確認');
   const ok=await load(seq);if(ok)message=decision==='ack-committed'?'已確認正式交易紀錄。':'已取消未提交命令，原交易不得再執行。';return ok;
  });
 }
 function formCommand(type,fields){
  if(!canPrepare())throw Error('請先取得最新正式資料並處理待確認交易');
  const s=data.state,f=k=>String(fields[k]??'').trim(),n=k=>{const v=f(k);if(!/^-?\d+$/.test(v)||!Number.isSafeInteger(Number(v)))throw Error('數量須為整數');return Number(v);};
  const entity=(rows,id)=>{const r=rows.find(x=>x.id===id);if(!r)throw Error('請選擇有效資料');return r;};
  if(type==='template.import'){
   const items=missingDesignCatalog(s.templates).slice(0,24).map(({id,title,category})=>({id,title,category}));
   if(!items.length)throw Error('公司項目庫已完整匯入');
   return {type,items};
  }
  if(type==='store.add')return {type,id:newId(),name:f('name')};
  if(type==='template.add')return {type,id:newId(),title:f('title'),category:f('category')};
  if(type==='project.add')return {type,id:newId(),storeId:entity(s.stores,f('storeId')).id,title:f('title'),date:f('date'),dueDate:f('dueDate')||null};
  if(type==='task.add'){const p=entity(s.projects,f('projectId'));return {type,projectId:p.id,revision:p.revision,id:newId(),title:f('title'),category:f('category'),required:true};}
  if(type==='task.add-template'){const p=entity(s.projects,f('projectId')),t=entity(s.templates,f('templateId'));if(p.tasks.some(x=>x.templateId===t.id))throw Error('此項目已加入案件');return {type:'task.add',projectId:p.id,revision:p.revision,id:newId(),templateId:t.id,required:true};}
  if(type==='task.reorder'){const p=entity(s.projects,f('projectId')),i=p.tasks.findIndex(t=>t.id===f('id'));if(i<0)throw Error('找不到指定任務');const direction=f('direction'),target=f('targetId');const j=target?p.tasks.findIndex(t=>t.id===target):i+(direction==='up'?-1:direction==='down'?1:0);if(j<0||j>=p.tasks.length||i===j)throw Error('無法移動任務');const ids=p.tasks.map(t=>t.id);ids.splice(j,0,ids.splice(i,1)[0]);return {type,projectId:p.id,revision:p.revision,ids};}
  if(type==='task.complete'||type==='task.remove'){const p=entity(s.projects,f('projectId')),t=entity(p.tasks,f('id'));return {type,projectId:p.id,revision:p.revision,id:t.id,...(type==='task.complete'?{done:!t.done}:{})};}
  if(type==='product.add')return {type,id:newId(),sku:f('sku'),familyId:entity(s.templates,f('familyId')).id,name:f('name'),unit:f('unit'),specification:f('specification'),version:f('version')};
  if(type==='batch.add')return {type,id:newId(),productId:entity(s.products,f('productId')).id,date:f('date'),planned:n('planned'),printed:n('printed'),...(f('vendor')?{vendor:f('vendor')}:{})};
  if(type==='batch.printed')return {type,id:entity(s.batches,f('id')).id,printed:n('printed')};
  if(type==='stock.receipt'){const b=entity(s.batches,f('batchId'));return {type:'stock.move',id:newId(),productId:b.productId,batchId:b.id,date:f('date'),kind:'receipt',quantity:n('quantity')};}
  if(type==='stock.adjustment'){const p=entity(s.products,f('productId')),quantity=n('quantity'),direction=f('direction'),reason=f('reason');if(quantity<=0||!['plus','minus'].includes(direction)||!reason)throw Error('請填寫正整數數量、方向與盤點原因');if(direction==='minus'&&quantity>(data.stock.get(p.id)||0))throw Error('不得將庫存減至負數');return {type:'stock.move',id:newId(),productId:p.id,date:f('date'),kind:'adjustment',quantity:direction==='minus'?-quantity:quantity,reason};}
  if(type==='stock.opening'||type==='stock.scrap'){const p=entity(s.products,f('productId')),quantity=n('quantity'),reason=f('reason');if(quantity<=0||type==='stock.scrap'&&!reason)throw Error('數量或原因不符');return {type:'stock.move',id:newId(),productId:p.id,date:f('date'),kind:type.slice(6),quantity,...(reason?{reason}:{})};}
  if(type==='stock.issue'||type==='stock.return')return {type:'stock.move',id:newId(),productId:entity(s.products,f('productId')).id,storeId:entity(s.stores,f('storeId')).id,date:f('date'),kind:type.slice(6),quantity:n('quantity')};
  throw Error('不支援的操作');
 }
 function render({owner=false}={}){
  const h=esc,disabled=busy?' disabled':'';
  const table=(headers,rows)=>rows.length?'<div style="overflow-x:auto"><table class="data-table"><thead><tr>'+headers.map(x=>'<th scope="col">'+h(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+h(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="small muted">目前沒有資料。</p>';
  let out='<section class="soft-card card-pad-lg section-space" data-wp-design><div class="card-head"><div><h2 class="card-title">美工管理</h2><p class="card-sub">潔而樂</p></div><button type="button" class="soft-button primary" data-action="design-refresh"'+disabled+'>'+(busy?'讀取中…':'重新讀取')+'</button></div>'+
  '<div class="wp-section-tabs wp-design-tabs" role="group" aria-label="美工功能">'+designTabs.map(([k,label])=>'<button type="button" class="soft-button'+(tab===k?' primary':'')+'" data-action="design-tab" data-tab="'+k+'" aria-pressed="'+String(tab===k)+'">'+h(label)+'</button>').join('')+'</div>'+
  (error?'<p role="alert">'+h(error)+'</p>':'')+
  (!data?(busy?mobileSkeleton('正在讀取美工資料…'):error?'':'<p class="small muted">尚未讀取資料。</p>'):'<p class="small muted" role="status">確認版本 '+data.revision+' · '+(writesEnabled?'正式編輯模式':'唯讀模式')+'</p>');
  if(message)out+='<p role="status">'+h(message)+'</p>';
  if(!data){
   if(owner&&!busy&&(error.includes('尚未開通')||error.includes('資料庫設定尚未驗證')))out+='<details class="notice"><summary>管理員：核對美工設定</summary><p class="small">請至系統設定 → 美工服務，先核對目前狀態。只有確認從未建立時才可建立私人資料庫，保持寫入停用。已有、部分或中斷設定不得重建。完成後回到此處重新讀取。</p></details>';
   return out+'</section>';
  }
  if(pending){const p=pending,committed=p.receipt.state==='committed';out+='<div class="notice section-space"><h3>待確認交易</h3><p>'+h(committed?'已入帳 · 版本 '+p.receipt.committedRevision:'尚未入帳 · 原始版本 '+p.input.expectedRevision)+'</p><p class="small">'+h(p.input.requestId)+'</p>'+designCommandSummary(p.input.command,data.state,h)+'<details><summary>原始交易命令</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+h(JSON.stringify(p.input.command,null,2))+'</pre></details><div class="row">'+(!committed&&writesEnabled&&p.receipt.revision===p.input.expectedRevision&&data.revision===p.input.expectedRevision?'<button type="button" class="soft-button primary" data-action="design-commit"'+disabled+'>正式提交原交易</button>':'')+'<button type="button" class="soft-button" data-action="design-resolve"'+disabled+'>'+(committed?'確認已入帳':'取消未提交交易')+'</button></div></div>';}
  const s=data.state,product=id=>s.products.find(p=>p.id===id),store=id=>s.stores.find(p=>p.id===id)?.name||'—';
  const projectRows=()=>s.projects.map(p=>[p.title,store(p.storeId),p.date,p.dueDate??'—',p.tasks.filter(t=>t.done).length+' / '+p.tasks.length]);
  if(tab==='overview')out+='<div class="stats-grid section-space">'+[['店家',s.stores.length],['案件',s.projects.length],['品項',s.products.length],['庫存異動',s.entries.length]].map(([label,n])=>'<div class="soft-card stat-card"><span class="surface-label">'+h(label)+'</span><div class="stat-number">'+n+'</div></div>').join('')+'</div>'+table(['案件','店家','成立日','截止日','已完成'],projectRows());
  if(tab==='projects')out+=designProjectView(s,projectId,canPrepare(),capture);
  if(tab==='templates'){
   out+=designTemplateView(s.templates);
   if(canPrepare()){
    const remaining=missingDesignCatalog(s.templates).length;
    if(remaining)out+='<div class="notice section-space"><strong>公司標準製作項目庫</strong><p class="small">尚有 '+remaining+' 個項目未匯入；僅新增名稱與分類，不產生店家、庫存或印刷紀錄。</p><button type="button" class="soft-button primary" data-action="design-catalog-import">匯入下一批 '+Math.min(24,remaining)+' 項</button></div>';
   }
  }
  if(tab==='printing')out+=table(['品項','日期','計畫量','實印量','單位','廠商'],s.batches.map(b=>[product(b.productId)?.name,b.date,b.planned,b.printed,product(b.productId)?.unit,b.vendor??'—']));
  if(tab==='stock')out+=designStockView(s,data.stock,canPrepare())+'<h3 class="card-title section-space">最近 100 筆流水</h3>'+table(['日期','品項','類型','數量','單位','店家','登記人'],s.entries.slice(-100).reverse().map(e=>[e.date,product(e.productId)?.name,({opening:'期初',receipt:'入庫',issue:'出庫',return:'退回',scrap:'報廢',adjustment:'調整'})[e.kind]||e.kind,e.quantity,e.unit,store(e.storeId),e.operator??'—']));
  if(tab==='statistics'){
   const rows=s.products.map(p=>{const es=s.entries.filter(e=>e.productId===p.id),issued=es.filter(e=>e.kind==='issue'||e.kind==='return').reduce((n,e)=>n+(e.kind==='issue'?e.quantity:-e.quantity),0),stores=new Map();for(const e of es)if(e.kind==='issue'||e.kind==='return')stores.set(e.storeId,(stores.get(e.storeId)||0)+(e.kind==='issue'?e.quantity:-e.quantity));return [p.sku,p.name,p.unit,s.batches.filter(b=>b.productId===p.id).reduce((n,b)=>n+b.printed,0),issued,[...stores.values()].filter(n=>n>0).length,data.stock.get(p.id)??0];});
   out+='<p class="small muted">累計至目前確認版本，按品項與單位分開統計，不混加不同單位。</p>'+table(['SKU','品項','單位','累計實印','累計淨出庫','採用店家','現有庫存'],rows);
  }
  if(canPrepare()&&!capture)out+=designForms(tab,s,h);
  return out+'</section>';
 }
 return {reset,select,selectProject,toggleCapture,refresh,render,prepare,commit,resolve,formCommand,canPrepare,busy:()=>busy,pending:()=>pending};
}

/** Small formal forms, progressively shown by tab. All selectors derive from confirmed snapshots. */
function designForms(tab,s,h){
 const field=(name,label,type='text',optional=false)=>'<label class="form-group"><span class="field-label">'+h(label)+'</span><input class="input" name="'+name+'" type="'+type+'" '+(optional?'':'required')+(type==='number'?' step="1" min="0"':'')+(type==='text'?' maxlength="500"':'')+'></label>';
 const choice=(name,label,rows,display)=>'<label class="form-group"><span class="field-label">'+h(label)+'</span><select class="input" required name="'+name+'"><option value="">請選擇</option>'+rows.map(x=>'<option value="'+h(x.id)+'">'+h(display(x))+'</option>').join('')+'</select></label>';
 const form=(type,label,body)=>'<details class="soft-card card-pad-lg section-space"><summary>'+h(label)+'</summary><form data-design-form="'+type+'"><div class="form-fields">'+body+'</div><button type="submit" class="soft-button primary">保存待確認命令</button></form></details>';
 const product=()=>choice('productId','品項',s.products,p=>p.sku+' · '+p.name);
 const store=()=>choice('storeId','店家',s.stores,p=>p.name);
 const date=()=>field('date','日期','date');
 const quantity=()=>field('quantity','數量','number');
 let out='';
 if(tab==='projects'){
  out+=form('store.add','新增店家',field('name','店名'));
  if(s.stores.length)out+=form('project.add','新增案件',store()+field('title','案件名稱')+date()+field('dueDate','截止日','date',true));
  if(s.projects.length)out+=form('task.add','新增案件工作',choice('projectId','案件',s.projects,p=>p.title)+field('title','工作名稱')+field('category','類別'));

 }
 if(tab==='templates')out+=form('template.add','新增製作項目',field('title','項目名稱')+field('category','類別'));
 if(tab==='printing'){
  if(s.templates.length)out+=form('product.add','新增印刷品項',field('sku','SKU')+choice('familyId','製作項目',s.templates,t=>t.title)+field('name','品項名稱')+field('unit','單位')+field('specification','規格')+field('version','版本'));
  if(s.products.length)out+=form('batch.add','新增印刷批次',product()+date()+field('planned','計畫量','number')+field('printed','實印量','number')+field('vendor','廠商','text',true));
  if(s.batches.length)out+=form('batch.printed','更新實印量',choice('id','印刷批次',s.batches,b=>b.date+' · '+(s.products.find(p=>p.id===b.productId)?.name||b.productId)+' · '+b.printed)+field('printed','實印量','number'));
 }
 if(tab==='stock'){
  if(s.batches.length)out+=form('stock.receipt','入庫登記',choice('batchId','印刷批次',s.batches,b=>b.date+' · '+(s.products.find(p=>p.id===b.productId)?.name||b.productId))+date()+quantity());
  if(s.products.length){
   out+=form('stock.opening','期初登記（僅首次）',product()+date()+quantity());
   out+=form('stock.scrap','報廢登記',product()+date()+quantity()+field('reason','報廢原因'));
  }
  if(s.products.length&&s.stores.length){
   out+=form('stock.issue','出庫登記',product()+store()+date()+quantity());
   out+=form('stock.return','退回登記',product()+store()+date()+quantity());
  }
 }
 return out;
}

function missingDesignCatalog(templates){return DESIGN_CATALOG.filter(t=>!templates.some(x=>x.title===t.title&&x.category===t.category));}
function designCommandSummary(c,s,h){
 if(c.type==='template.import')return '<p><strong>匯入 '+c.items.length+' 個公司標準製作項目</strong></p><ul>'+c.items.map(t=>'<li>'+h(t.category+' · '+t.title)+'</li>').join('')+'</ul>';
 const names={'store.add':'新增店家','template.add':'新增製作項目','project.add':'新增案件','task.add':'新增案件工作','task.reorder':'調整任務順序','task.complete':'切換工作完成狀態','task.remove':'移除案件工作','product.add':'新增印刷品項','batch.add':'新增印刷批次','batch.printed':'更新實印量','stock.move':({receipt:'入庫',issue:'出庫',return:'退回'})[c.kind]||'庫存異動'};
 const p=s.projects.find(x=>x.id===c.projectId),product=s.products.find(x=>x.id===c.productId),store=s.stores.find(x=>x.id===c.storeId),batch=s.batches.find(x=>x.id===(c.batchId||c.id));
 const parts=[c.title||c.name,s.templates.find(t=>t.id===c.templateId)?.title,p?.title,p?.tasks.find(x=>x.id===c.id)?.title,product?.name,store?.name,c.sku,c.date,batch&&('批次 '+batch.date),c.quantity!==undefined?'數量 '+c.quantity+(product?' '+product.unit:''):null,c.reason,c.type==='task.reorder'?c.ids.map(id=>p?.tasks.find(t=>t.id===id)?.title||id).join(' → '):null,c.printed!==undefined?'實印 '+c.printed:null,c.planned!==undefined?'計畫 '+c.planned:null,typeof c.done==='boolean'?(c.done?'設為完成':'設為待處理'):null].filter(Boolean);
 return '<p><strong>'+h(names[c.type]||c.type)+'</strong></p><p>'+parts.map(h).join(' · ')+'</p>';
}
