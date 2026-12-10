import {requireId,requireText,requireDate,quantity,checkedAdd,uniqueMap} from './model.js';
export function createProduct({id,sku,familyId,name,unit,specification,version,material}){
 return {id:requireId(id),sku:requireText(sku,'sku'),familyId:requireId(familyId,'family id'),name:requireText(name),unit:requireText(unit,'unit'),specification:requireText(specification,'specification'),version:requireText(version,'version'),...(material===undefined?{}:{material:requireText(material,'material')})};
}
export function createPrintBatch({id,productId,date,planned,printed,vendor}){
 return {id:requireId(id),productId:requireId(productId),date:requireDate(date),planned:quantity(planned,{zero:true}),printed:quantity(printed,{zero:true}),...(vendor===undefined||vendor===''?{}:{vendor:requireText(vendor,'vendor')})};
}
const kinds=new Set(['opening','receipt','issue','return','scrap','adjustment']);
const storeKey=(productId,storeId)=>JSON.stringify([productId,storeId]);
// Replays in append order. Dates are nondecreasing per product; corrections are
// new entries, not destructive edits. No writes occur in this pure function.
export function replayInventory({products,batches=[],entries=[]}){
 const catalog=uniqueMap(products,'product id'),batchMap=uniqueMap(batches,'batch id');
 if(new Set(products.map(p=>p.sku)).size!==products.length)throw Error('duplicate sku');
 for(const p of products)createProduct(p);
 for(const b of batches){createPrintBatch(b);if(!catalog.has(b.productId))throw Error('unknown batch product');}
 const stock=new Map(products.map(p=>[p.id,0])),received=new Map(),delivered=new Map(),seen=new Set(),requests=new Set(),lastDate=new Map(),opened=new Set();
 for(const e of entries){
  requireId(e.id);requireId(e.requestId,'request id');requireDate(e.date);
  if(seen.has(e.id)||requests.has(e.requestId))throw Error('duplicate inventory entry or request');
  seen.add(e.id);requests.add(e.requestId);
  const p=catalog.get(requireId(e.productId));if(!p||!kinds.has(e.kind))throw Error('invalid inventory entry');
  if(e.unit!==p.unit)throw Error('unit mismatch');
  if(lastDate.has(p.id)&&e.date<lastDate.get(p.id))throw Error('backdated inventory entry');
  if(e.kind==='opening'&&(opened.has(p.id)||lastDate.has(p.id)))throw Error('opening must be first');
  if(e.kind==='opening')opened.add(p.id);
  lastDate.set(p.id,e.date);
  const n=quantity(e.quantity,{signed:e.kind==='adjustment'});
  if(e.kind==='adjustment'||e.kind==='scrap')requireText(e.reason,'reason');
  if(e.kind==='receipt'){
   const b=batchMap.get(requireId(e.batchId,'batch id'));
   if(!b||b.productId!==p.id||e.date<b.date)throw Error('invalid receipt batch');
   const sum=checkedAdd(received.get(b.id)??0,n);
   if(sum>b.printed)throw Error('receipt exceeds printed quantity');
   received.set(b.id,sum);
  }else if(e.batchId!=null)throw Error('unexpected batch');
  if(e.kind==='issue'||e.kind==='return'){
   const key=storeKey(p.id,requireId(e.storeId,'store id')),sum=checkedAdd(delivered.get(key)??0,e.kind==='issue'?n:-n);
   if(sum<0)throw Error('return exceeds delivered quantity');
   delivered.set(key,sum);
  }else if(e.storeId!=null)throw Error('unexpected store');
  const delta=['issue','scrap'].includes(e.kind)?-n:n;
  const balance=checkedAdd(stock.get(p.id),delta);
  if(balance<0)throw Error('negative stock');
  stock.set(p.id,balance);
 }
 return {stock,received,delivered};
}
const signature=e=>JSON.stringify(['id','requestId','date','productId','unit','kind','quantity','batchId','storeId','reason'].map(k=>e[k]??null));
export function appendInventoryEntry(state,entry){
 const prior=state.entries.find(e=>e.requestId===entry.requestId);
 if(prior){
  if(signature(prior)!==signature(entry))throw Error('request payload conflict');
  replayInventory(state);return state;
 }
 const next={...state,entries:[...state.entries,{...entry}]};
 replayInventory(next);
 return next;
}
