// 美工伺服器交易核心（候選）：不依賴 DOM、模擬資料或瀏覽器儲存。
// 由外部注入授權、互斥鎖、流水儲存與伺服器時間，供 GAS 及測試使用。
import {requireId,requireText,requireDate,createProject,changeProject,checkedAdd} from './model.js';
import {createProduct,createPrintBatch,replayInventory,appendInventoryEntry,createInventoryReplay} from './inventory.js';
// 將公司授權純函式納入獨立候選 IIFE，正式主程式不引用。
export {resolveArtworkAccess,artworkEntryCapability} from './access.js';
import {ARTWORK_EVENT_LIMIT,ARTWORK_EVENT_BYTES,artworkCapacity} from './capacity.js';
export {ARTWORK_EVENT_LIMIT,ARTWORK_EVENT_BYTES,ARTWORK_TOTAL_CHARS,artworkCapacity} from './capacity.js';
const empty=()=>({stores:[],templates:[],projects:[],products:[],batches:[],entries:[]});
// 明確列出每種命令允許的欄位，不接受客戶端指定稽核人、時間、庫存或整份狀態。
const fields=Object.freeze({
 'store.add':['id','name'],'template.add':['id','title','category'],'template.import':['items'],
 'project.add':['id','storeId','title','date','dueDate','newStoreName'],
 'task.add':['projectId','revision','id','templateId','title','category','index','required'],
 'task.complete':['projectId','revision','id','done'],'task.remove':['projectId','revision','id'],
 'task.reorder':['projectId','revision','ids'],
 'product.add':['id','sku','familyId','name','unit','specification','version','material'],
 'batch.add':['id','productId','date','planned','printed','vendor'],'batch.printed':['id','printed'],
 'stock.move':['id','productId','date','kind','quantity','batchId','storeId','reason']
});
function record(value){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('資料格式錯誤');return value;}
function strictKeys(value,keys){record(value);if(Object.keys(value).some(k=>!keys.includes(k)))throw Error('包含未允許欄位');}
function safeId(value){requireId(value);if(!/^[A-Za-z0-9_-]{1,120}$/.test(value))throw Error('識別碼格式錯誤');return value;}
function version(value){if(!Number.isSafeInteger(value)||value<0)throw Error('版本格式錯誤');return value;}
// 固定欄位順序序列化；同一請求不因 JSON 鍵順序不同而被判為不同內容。
function canonical(input){
 record(input);strictKeys(input,['companyId','requestId','expectedRevision','command']);
 if(input.companyId!=='jie')throw Error('公司範圍未授權');
 const requestId=safeId(input.requestId);
 if(requestId.length<12)throw Error('請求識別碼過短');
 const c=record(input.command),keys=Object.hasOwn(fields,c.type)?fields[c.type]:null;
 if(!keys)throw Error('未知美工操作');strictKeys(c,['type',...keys]);
 const command={type:c.type};for(const k of keys)if(Object.hasOwn(c,k))command[k]=c[k];
 if(c.type==='template.import'){
  if(!Array.isArray(c.items)||c.items.length<1||c.items.length>24)throw Error('每次匯入須為 1 至 24 個項目');
  command.items=c.items.map(item=>{strictKeys(item,['id','title','category']);return {id:safeId(item.id),title:requireText(item.title),category:requireText(item.category)};});
 }
 return {companyId:'jie',requestId,expectedRevision:version(input.expectedRevision),command};
}
function entity(items,id){safeId(id);const item=items.find(x=>x.id===id);if(!item)throw Error('找不到指定資料');return item;}
function unique(items,id){safeId(id);if(items.some(x=>x.id===id))throw Error('識別碼重複');}
function add(state,key,value){return {...state,[key]:[...state[key],value]};}
// 每個事件只允許一個業務命令。資料由已提交的事件重建，完成任務不會改庫存。
export function applyArtworkCommand(state,c,requestId,actor){return applyCommand(state,c,requestId,actor,null);}
// 私有重播路徑才可使用已逐筆驗證的暫時索引；公開命令維持完整驗證。
function applyCommand(state,c,requestId,actor,index){
 switch(c.type){
 case 'store.add':{
  unique(state.stores,c.id);const name=requireText(c.name,'店名');
  if(state.stores.some(x=>x.name===name))throw Error('店家名稱重複');
  return add(state,'stores',{id:c.id,name});
 }
 case 'template.add':{
  unique(state.templates,c.id);const title=requireText(c.title),category=requireText(c.category);
  if(state.templates.some(x=>x.title===title&&x.category===category))throw Error('模板重複');
  return add(state,'templates',{id:c.id,title,category});
 }
 case 'template.import':{
  if(!Array.isArray(c.items)||c.items.length<1||c.items.length>24)throw Error('匯入項目數量不符');
  let next=state;for(const item of c.items){strictKeys(item,['id','title','category']);next=applyArtworkCommand(next,{type:'template.add',...item},requestId,actor);}return next;
 }
 case 'project.add':{
  unique(state.projects,c.id);
  // 新店家與案件放在同一事件，任一驗證失敗都不會留下半成品。
  const next=c.newStoreName===undefined?(entity(state.stores,c.storeId),state):applyArtworkCommand(state,{type:'store.add',id:c.storeId,name:c.newStoreName},requestId,actor);
  return add(next,'projects',{...createProject(c),...(actor===undefined?{}:{createdBy:actor})});
 }
 case 'task.add':case 'task.complete':case 'task.remove':case 'task.reorder':{
  const p=entity(state.projects,c.projectId);version(c.revision);
  const cmd={type:c.type.slice(5)};
  if(cmd.type==='reorder'){if(!Array.isArray(c.ids)||c.ids.length>100)throw Error('任務順序錯誤');cmd.ids=c.ids.map(safeId);}
  else cmd.id=safeId(c.id);
  if(cmd.type==='add'){
   if(p.tasks.length>=100)throw Error('單一案件任務達上限');
   if(c.templateId!==undefined){cmd.template=entity(state.templates,c.templateId);if(p.tasks.some(t=>t.templateId===c.templateId))throw Error('此模板已加入');}
   else{cmd.title=c.title;cmd.category=c.category;}
   cmd.index=c.index;cmd.required=c.required;
  }else if(cmd.type==='complete')cmd.done=c.done;
  const next=changeProject(p,c.revision,cmd);
  return {...state,projects:state.projects.map(x=>x.id===p.id?next:x)};
 }
 case 'product.add':{
  unique(state.products,c.id);entity(state.templates,c.familyId);const p=createProduct(c);
  if(state.products.some(x=>x.sku.toUpperCase()===p.sku.toUpperCase()))throw Error('SKU 重複');
  return add(state,'products',p);
 }
 case 'batch.add':{
  unique(state.batches,c.id);entity(state.products,c.productId);
  return add(state,'batches',createPrintBatch(c));
 }
 case 'batch.printed':{
  const b=entity(state.batches,c.id),next={...state,batches:state.batches.map(x=>x.id===b.id?createPrintBatch({...x,printed:c.printed}):x)};
  replayInventory(next);return next;
 }
 case 'stock.move':{
  if(index)safeId(c.id);else unique(state.entries,c.id);
  const p=entity(state.products,c.productId);
  // 登記人來自伺服器已驗證身分，禁止客戶端偽造。
  const e={id:c.id,requestId,productId:p.id,unit:p.unit,date:c.date,kind:c.kind,quantity:c.quantity,...(actor===undefined?{}:{operator:actor})};
  if(c.batchId!==undefined){entity(state.batches,c.batchId);e.batchId=c.batchId;}
  if(c.storeId!==undefined){entity(state.stores,c.storeId);e.storeId=c.storeId;}
  if(c.reason!==undefined)e.reason=requireText(c.reason);
  if(index){index.append(e);return {...state,entries:[...state.entries,e]};}
  return appendInventoryEntry(state,e);
 }
 default:throw Error('未知美工操作');
 }
}
// 逐筆驗證流水的版本、公司、請求唯一性與業務規則；損毀資料禁止繼續覆寫。
export function replayArtworkEvents(events){return replayEvents(events,true);}
// 保留無索引的完整驗證路徑供測試及效能對照；不改變正式服務呼叫方式。
export function replayArtworkEventsReference(events){return replayEvents(events,false);}
function replayEvents(events,incremental){
 artworkCapacity(events);
 let state=empty(),revision=0;const requests=new Map();
 let inventory=incremental?createInventoryReplay(state):null;
 for(const e of events){
  strictKeys(e,['revision','actor','occurredAt','input']);
  if(e.revision!==revision+1||typeof e.actor!=='string'||!e.actor||e.actor.length>200||typeof e.occurredAt!=='string'||!Number.isFinite(Date.parse(e.occurredAt)))throw Error('流水格式損毀');
  const input=canonical(e.input);
  if(input.expectedRevision!==revision||requests.has(input.requestId))throw Error('流水版本或請求重複');
  const previous=state;
  state=applyCommand(state,input.command,input.requestId,e.actor,inventory);
  // 品項/批次變更時重建索引，保留當時實印量限制；不得以最終批次狀態掩蓋非法歷史。
  if(incremental&&(previous.products!==state.products||previous.batches!==state.batches))inventory=createInventoryReplay(state);
  revision=e.revision;requests.set(input.requestId,{event:e,input});
 }
 return {state,revision,requests};
}
// 授權在讀取前與取得鎖後皆執行；資料與稽核同一事件寫入，沒有第二筆稽核寫入窗口。
export function createArtworkService({authorize,withLock,readEvents,appendEvent,now}){
 const actorFor=context=>{const a=authorize(context);if(typeof a!=='string'||!a||a.length>200)throw Error('未授權');return a;};
 const snapshot=r=>({companyId:'jie',revision:r.revision,state:r.state});
 return {
  read(context){
   actorFor(context);
   return withLock(()=>{actorFor(context);return snapshot(replayArtworkEvents(readEvents()));});
  },
  // Read-only receipt lookup. Same actor and exact canonical command are mandatory.
  inspect(context,raw){
   actorFor(context);const input=canonical(raw);
   if(JSON.stringify(input).length>ARTWORK_EVENT_BYTES-1024)throw Error('單次操作過大');
   return withLock(()=>{
    const actor=actorFor(context),current=replayArtworkEvents(readEvents()),prior=current.requests.get(input.requestId);
    if(prior){
     if(prior.event.actor!==actor||JSON.stringify(prior.input)!==JSON.stringify(input))throw Error('請求識別碼重複使用');
     return {requestId:input.requestId,state:'committed',revision:current.revision,committedRevision:prior.event.revision};
    }
    if(current.revision<input.expectedRevision)throw Error('美工流水版本倒退或預期版本無效');
    return {requestId:input.requestId,state:'uncommitted',revision:current.revision,committedRevision:null};
   });
  },
  execute(context,raw,{structured=false}={}){
   actorFor(context);const input=canonical(raw);
   // 限制單次事件大小，避免超出 Sheets 儲存格容量；字元上限比原生限制保守。
   if(JSON.stringify(input).length>ARTWORK_EVENT_BYTES-1024)throw Error('單次操作過大');
   return withLock(()=>{
    const actor=actorFor(context),events=readEvents(),current=replayArtworkEvents(events),prior=current.requests.get(input.requestId);
    if(prior){
     if(prior.event.actor!==actor||JSON.stringify(prior.input)!==JSON.stringify(input))throw Error('請求識別碼重複使用');
     return {...snapshot(current),requestId:input.requestId,committedRevision:prior.event.revision,deduplicated:true};
    }
    // 只有鎖內完整重播且確認原 requestId 不存在後，才能宣告本次未提交。
    if(input.expectedRevision!==current.revision){
     if(structured)return {kind:'rejected',requestId:input.requestId,code:'conflict'};
     throw Error('CONFLICT:美工資料已更新，請重新讀取');
    }
    let state;
    try{
     if(current.revision>=ARTWORK_EVENT_LIMIT)throw Error('流水達候選容量上限，須先建立歸檔方案');
     state=applyArtworkCommand(current.state,input.command,input.requestId,actor);
    }catch(error){if(structured)return {kind:'rejected',requestId:input.requestId,code:'invalid'};throw error;}
    const event={revision:checkedAdd(current.revision,1),actor,occurredAt:now(),input};
    if(typeof event.occurredAt!=='string'||!Number.isFinite(Date.parse(event.occurredAt)))throw Error('伺服器時間無效');
    if(JSON.stringify(event).length>ARTWORK_EVENT_BYTES)throw Error('單次事件過大');
    // 拒絕超過總容量的追加；先前已提交的同 ID 重送仍可確認。
    artworkCapacity([...events,event]);
    appendEvent(event);
    return {...snapshot({state,revision:event.revision}),requestId:input.requestId,committedRevision:event.revision,deduplicated:false};
   });
  }
 };
}
