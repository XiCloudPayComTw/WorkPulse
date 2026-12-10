import {requireId,requireDate,checkedAdd} from './model.js';
import {replayInventory} from './inventory.js';
// Product-level statistics; never add quantities across different SKU units.
export function summarizeArtwork(state,{start,end,eligibleStoreIds=null}){
 requireDate(start);requireDate(end);if(start>end)throw Error('invalid period');
 const eligible=eligibleStoreIds===null?null:new Set(eligibleStoreIds.map(id=>requireId(id,'store id')));
 replayInventory(state);
 const asOf={...state,entries:state.entries.filter(e=>e.date<=end)};
 const balances=replayInventory(asOf).stock;
 const rows=new Map(state.products.map(p=>[p.id,{productId:p.id,unit:p.unit,printed:0,netIssued:0,stock:balances.get(p.id),stores:new Map()}]));
 for(const b of state.batches??[]){if(b.date>=start&&b.date<=end){const row=rows.get(b.productId);row.printed=checkedAdd(row.printed,b.printed);}}
 for(const e of state.entries){
  if(e.date<start||e.date>end||!['issue','return'].includes(e.kind)||eligible&&!eligible.has(e.storeId))continue;
  const row=rows.get(e.productId),delta=e.kind==='issue'?e.quantity:-e.quantity;
  row.netIssued=checkedAdd(row.netIssued,delta);
  const store=row.stores.get(e.storeId)??{net:0,issues:0};
  store.net=checkedAdd(store.net,delta);if(e.kind==='issue')store.issues++;
  row.stores.set(e.storeId,store);
 }
 return [...rows.values()].map(({stores,...row})=>{
  const adopted=[...stores.values()].filter(s=>s.net>0);
  return {...row,adoptedStores:adopted.length,eligibleStores:eligible?.size??null,adoptionRate:eligible?.size?adopted.length/eligible.size:null,repeatIssueStores:adopted.filter(s=>s.issues>1).length};
 });
}
export function compareDemand(current,previous){
 if(current.productId!==previous.productId||current.unit!==previous.unit)throw Error('incomparable product');
 const delta=checkedAdd(current.netIssued,-previous.netIssued);
 return {delta,rate:previous.netIssued>0?delta/previous.netIssued:null,newDemand:previous.netIssued===0&&current.netIssued>0};
}
