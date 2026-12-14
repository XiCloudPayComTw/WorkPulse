// 獨立需求分析：以 SKU 與單位區分品項，依實際出庫扣退回，不以印刷量代替需求。
import {checkedAdd} from '../src/features/artwork/model.js';
import {replayInventory} from '../src/features/artwork/inventory.js';
import {months,monthRange,units} from './data.js';
// 最近三個完整展示月份平均淨出庫作為一個月目標；缺歷史或負需求不提供補印數字。
export function replenishment(history,stock,pending){
 if(history.length!==3||history.some(x=>!x.known||x.net<0))return null;
 const target=Math.ceil(history.reduce((n,x)=>checkedAdd(n,x.net),0)/3);
 return {target,quantity:Math.max(0,target-checkedAdd(stock,pending))};
}
// 驗證交易後，單次掃描截止日前的流水及批次，依月份、品項及店家聚合。
export function demandAnalysis(data,{month,unit}){
 if(!units.includes(unit))throw Error('invalid unit');
 const available=data.periods??months;
 const {end}=monthRange(month),periods=available.slice(0,available.indexOf(month)+1);
 replayInventory(data);
 const asOf=replayInventory({...data,entries:data.entries.filter(e=>e.date<=end)});
 const stores=new Map(data.stores.map(s=>[s.id,s]));
 const rows=new Map(data.products.filter(p=>p.unit===unit).map(product=>[product.id,{product,first:null,pending:0,months:new Map(periods.map(m=>[m,{month:m,printed:0,gross:0,returned:0,net:0,stores:new Map()}]))}]));
 const mark=(r,date)=>{if(r.first===null||date<r.first)r.first=date;};
 // 已印待點收以截止日前的批次與點收計算，不包含未印計畫。
 for(const b of data.batches){
  const r=rows.get(b.productId);if(!r||b.date>end)continue;
  mark(r,b.date);const c=r.months.get(b.date.slice(0,7));
  if(c)c.printed=checkedAdd(c.printed,b.printed);
  r.pending=checkedAdd(r.pending,b.printed-(asOf.received.get(b.id)??0));
 }
 // 出庫日使用 Set 去重，避免同日拆單被計為多次領取。
 for(const e of data.entries){
  const r=rows.get(e.productId);if(!r||e.date>end)continue;
  mark(r,e.date);const c=r.months.get(e.date.slice(0,7));
  if(!c||!['issue','return'].includes(e.kind)||!stores.has(e.storeId))continue;
  const issue=e.kind==='issue',delta=issue?e.quantity:-e.quantity;
  if(issue)c.gross=checkedAdd(c.gross,e.quantity);else c.returned=checkedAdd(c.returned,e.quantity);
  c.net=checkedAdd(c.net,delta);
  const s=c.stores.get(e.storeId)??{net:0,issueDates:new Set()};
  s.net=checkedAdd(s.net,delta);if(issue)s.issueDates.add(e.date);c.stores.set(e.storeId,s);
 }
 // 採用率母數暫用目前展示店家；重複領取不代表獨立補貨訂單或滿意度。
 return [...rows.values()].map(r=>{
  const history=[...r.months.values()].map(({stores:byStore,...c})=>{
   const positive=[...byStore.values()].filter(s=>s.net>0);
   return {...c,known:r.first!==null&&r.first<=monthRange(c.month).end,adopted:positive.length,repeat:positive.filter(s=>s.issueDates.size>=2).length,rate:stores.size?positive.length/stores.size:null,byStore};
  });
  const current=history.at(-1),previous=history.at(-2)??null;
  const comparable=current.known&&previous?.known;
  const delta=comparable?checkedAdd(current.net,-previous.net):null;
  const growth=comparable&&previous.net>0?delta/previous.net:null;
  const status=!comparable?'無可比前期':previous.net===0&&current.net>0?'新需求':delta>0?'上升':delta<0?'下降':'持平';
  const stock=asOf.stock.get(r.product.id);
  return {product:r.product,history,current,previous,delta,growth,status,stock,pending:r.pending,suggestion:replenishment(history.slice(-3),stock,r.pending)};
 }).sort((a,b)=>b.current.adopted-a.current.adopted||b.current.net-a.current.net||a.product.sku.localeCompare(b.product.sku));
}
