// 同步驗收專用模擬伺服器：使用真正候選交易核心、虛構資料及記憶體事件。
import {createArtworkService} from '../src/features/artwork/service.js';
import {createArtworkSync} from '../src/features/artwork/sync.js';
// 固定種子由伺服器指令建立，兩個使用者共用事件，但各自保留確認快照。
export function createSyncDemo(){
 const events=[],actorA={companyId:'jie',actor:'模擬美工 A'},actorB={companyId:'jie',actor:'模擬美工 B'};
 let lock=false,serial=0,mode='normal';
 const server=createArtworkService({
  authorize:c=>{if(c.companyId!=='jie'||![actorA.actor,actorB.actor].includes(c.actor))throw Error('未授權');return c.actor;},
  withLock:fn=>{if(lock)throw Error('鎖競爭');lock=true;try{return fn();}finally{lock=false;}},
  readEvents:()=>events,
  appendEvent:e=>events.push(e),
  now:()=>new Date().toISOString()
 });
 const id=()=> 'sync-preview-'+String(++serial).padStart(8,'0');
 const execute=(actor,command)=>server.execute(actor,{companyId:'jie',requestId:id(),expectedRevision:events.length,command});
 const seed=[
  {type:'store.add',id:'s1',name:'示範洗衣店 A'},
  {type:'store.add',id:'s2',name:'示範洗衣店 B'},
  {type:'template.add',id:'t1',title:'洗衣機操作說明',category:'機台圖貼'},
  {type:'template.add',id:'t2',title:'開幕宣傳海報',category:'行銷文宣'},
  {type:'project.add',id:'case1',storeId:'s1',title:'示範開幕美工',date:'2026-12-01'},
  {type:'task.add',projectId:'case1',revision:0,id:'task1',templateId:'t1'},
  {type:'task.add',projectId:'case1',revision:1,id:'task2',templateId:'t2'},
  {type:'task.complete',projectId:'case1',revision:2,id:'task1',done:true},
  {type:'product.add',id:'p1',sku:'SYNC-101',familyId:'t1',name:'洗衣機操作說明',unit:'張',specification:'A4',version:'1'},
  {type:'batch.add',id:'b1',productId:'p1',date:'2026-12-02',planned:20,printed:20},
  {type:'stock.move',id:'receipt1',productId:'p1',date:'2026-12-03',kind:'receipt',batchId:'b1',quantity:10}
 ];
 for(const c of seed)execute(actorA,c);
 // 僅此模擬轉接器能確定哪些錯誤發生在追加之前；正式 GAS 必須提供同等可信的回應契約。
 const transport=actor=>({
  async read(){return server.read(actor);},
  async execute(input){
   const fault=mode;mode='normal';
   if(fault==='offline')throw Error('模擬送出前斷線');
   let result;
   try{result=server.execute(actor,input);}
   catch(error){if(String(error.message).startsWith('CONFLICT:'))return {kind:'rejected',requestId:input.requestId,code:'conflict'};
    // 模擬記憶體追加不會失敗，其他業務驗證確定未提交。
    return {kind:'rejected',requestId:input.requestId,code:'invalid'};}
   if(fault==='lost')throw Error('模擬寫入後回應遺失');
   return {kind:'committed',...result};
  }
 });
 return {client:(onChange)=>createArtworkSync({transport:transport(actorA),newRequestId:id,onChange}),
  fault:value=>{mode=value;},
  otherIssue:()=>execute(actorB,{type:'stock.move',id:id(),productId:'p1',storeId:'s2',date:'2026-12-10',kind:'issue',quantity:1}),
  nextId:id,eventCount:()=>events.length};
}
