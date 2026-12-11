// 美工獨立統計：按 SKU 與計量單位統計，不與工作日誌混用。
import {requireId,requireDate,checkedAdd} from './model.js';
import {replayInventory} from './inventory.js';
// 品項級統計，不混加不同 SKU 的計量單位。
// 驗證區間與母數，計算期末庫存、印刷及店家需求。
export function summarizeArtwork(state,{start,end,eligibleStoreIds=null}){
 requireDate(start);requireDate(end);if(start>end)throw Error('invalid period');
 const eligible=eligibleStoreIds===null?null:new Set(eligibleStoreIds.map(id=>requireId(id,'store id')));
 replayInventory(state);
// 期末庫存只計入截止日以前的交易。
 const asOf={...state,entries:state.entries.filter(e=>e.date<=end)};
 const balances=replayInventory(asOf).stock;
 const rows=new Map(state.products.map(p=>[p.id,{productId:p.id,unit:p.unit,printed:0,netIssued:0,stock:balances.get(p.id),stores:new Map()}]));
// 印刷量以批次日期計入，與出庫交易分開。
 for(const b of state.batches??[]){if(b.date>=start&&b.date<=end){const row=rows.get(b.productId);row.printed=checkedAdd(row.printed,b.printed);}}
// 以淨交付計算需求，扣掉退回並遵守店家篩選。
 for(const e of state.entries){
  if(e.date<start||e.date>end||!['issue','return'].includes(e.kind)||eligible&&!eligible.has(e.storeId))continue;
  const row=rows.get(e.productId),delta=e.kind==='issue'?e.quantity:-e.quantity;
  row.netIssued=checkedAdd(row.netIssued,delta);
  const store=row.stores.get(e.storeId)??{net:0,issues:0};
  store.net=checkedAdd(store.net,delta);if(e.kind==='issue')store.issues++;
  row.stores.set(e.storeId,store);
 }
// 同一店家去重；母數未提供或為零時不計比例。
 return [...rows.values()].map(({stores,...row})=>{
  const adopted=[...stores.values()].filter(s=>s.net>0);
  return {...row,adoptedStores:adopted.length,eligibleStores:eligible?.size??null,adoptionRate:eligible?.size?adopted.length/eligible.size:null,repeatIssueStores:adopted.filter(s=>s.issues>1).length};
 });
}
// 比較相同品項與單位的前後期需求，前期為零不除零。
export function compareDemand(current,previous){
 if(current.productId!==previous.productId||current.unit!==previous.unit)throw Error('incomparable product');
 const delta=checkedAdd(current.netIssued,-previous.netIssued);
 return {delta,rate:previous.netIssued>0?delta/previous.netIssued:null,newDemand:previous.netIssued===0&&current.netIssued>0};
}
