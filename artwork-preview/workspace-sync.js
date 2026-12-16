// 六頁同步展示：把原有完整虛構資料轉成可重播的伺服器事件，不讀取真實資料。
import {createPreviewData} from './data.js';
import {createArtworkService,replayArtworkEvents} from '../src/features/artwork/service.js';
import {createArtworkSync} from '../src/features/artwork/sync.js';
import {workspaceDisplayState} from './workspace-state.js';
export const SIM_ACTOR='模擬美工 A';
const SIM_OTHER='模擬美工 B';
// 種子只在展示端產生，正式服務不接受整份快照寫入。事件順序保留原流水日期。
export function workspaceSeed(empty=false,catalog=null){
 const data=createPreviewData(empty,catalog),events=[];
 const append=(command,actor=SIM_ACTOR)=>{
  const revision=events.length+1;
  events.push({revision,actor,occurredAt:'2026-12-11T00:00:00.000Z',input:{companyId:'jie',requestId:'seed-event-'+revision,expectedRevision:revision-1,command}});
 };
 for(const s of data.stores)append({type:'store.add',...s});
 for(const t of data.templates)append({type:'template.add',...t});
 for(const p of data.projects){
  append({type:'project.add',id:p.id,storeId:p.storeId,title:p.title,date:p.date,dueDate:p.dueDate},p.previewOwner);
  let revision=0;
  for(const t of p.tasks){
   append({type:'task.add',projectId:p.id,revision:revision++,id:t.id,templateId:t.templateId,required:t.required},p.previewOwner);
   if(t.done)append({type:'task.complete',projectId:p.id,revision:revision++,id:t.id,done:true},p.previewOwner);
  }
 }
 for(const p of data.products)append({type:'product.add',...p});
 for(const b of data.batches)append({type:'batch.add',...b});
 for(const e of data.entries){
  const {requestId,unit,operator,...command}=e;
  append({type:'stock.move',...command},operator);
 }
 return events;
}
// 真候選核心持有獨立事件陣列；此轉接器才有權宣告確定未提交的模擬錯誤。
export function createWorkspaceSession({empty=false,onChange,catalog=null}={}){
 const events=workspaceSeed(empty,catalog);replayArtworkEvents(events);
 const context={companyId:'jie',actor:SIM_ACTOR},other={companyId:'jie',actor:SIM_OTHER};
 let serial=0,locked=false,fault='normal';
 const nextId=()=> 'workspace-request-'+String(++serial).padStart(8,'0');
 const server=createArtworkService({
  authorize:c=>{if(c.companyId!=='jie'||![SIM_ACTOR,SIM_OTHER].includes(c.actor))throw Error('未授權');return c.actor;},
  withLock:fn=>{if(locked)throw Error('鎖競爭');locked=true;try{return fn();}finally{locked=false;}},
  readEvents:()=>events,appendEvent:e=>events.push(e),now:()=>new Date().toISOString()
 });
 const transport={
  async read(){return server.read(context);},
  async execute(input){
   const mode=fault;fault='normal';
   if(mode==='offline')throw Error('模擬送出前斷線');
   const before=events.length;let result;
   try{result=server.execute(context,input);}
   catch(error){
    // 只有在記憶體事件數未變時才知道本次未寫入；正式 Sheets 不可套用此判斷。
    if(events.length!==before)throw error;
    return {kind:'rejected',requestId:input.requestId,code:String(error.message).startsWith('CONFLICT:')?'conflict':'invalid'};
   }
   if(mode==='lost')throw Error('模擬回應遺失');
   return {kind:'committed',...result};
  }
 };
 return {client:createArtworkSync({transport,newRequestId:nextId,onChange}),fault:v=>{fault=v;},eventCount:()=>events.length,
  otherIssue:()=>server.execute(other,{companyId:'jie',requestId:nextId(),expectedRevision:events.length,command:{type:'stock.move',id:nextId(),productId:'p0',storeId:'store-0',date:'2026-12-10',kind:'issue',quantity:1}})};
}
// 將伺服器確認快照映射到既有六頁資料形狀；模擬操作身分固定，不由表單任選。
export function displayState(snapshot){
 return workspaceDisplayState(snapshot,SIM_ACTOR);
}
