// 庫存展示控制器：交易皆走既有流水驗證，僅更新本機記憶體。
import {appendInventoryEntry,replayInventory} from '../src/features/artwork/inventory.js';
import {requireDate,requireText,quantity,checkedAdd} from '../src/features/artwork/model.js';
import {monthRange} from './data.js';
export const movementLabels=Object.freeze({opening:'期初庫存',receipt:'點收入庫',issue:'店家出庫',return:'店家退回',scrap:'報廢',adjustment:'盤點調整'});
// 正數表示增加庫存，負數表示扣除；盤點調整直接使用有正負號的數量。
export function movementDelta(e){return ['issue','scrap'].includes(e.kind)?-e.quantity:e.quantity;}
// 表單字串必須是安全整數，且不可空白、零或小數。
export function parseMovementQuantity(text,signed=false){
 if(typeof text!=='string'||!(/^-?\d+$/.test(text)))throw Error('請輸入非零整數');
 return quantity(Number(text),{signed});
}
// 依選定品項／批次推導單位，禁止跨店家、未知品項與超額交易。
// operator 僅為虛構登記人員，不是登入身分或正式稽核。
export function movementEntry(data,input,{month,unit}){
 const {id,requestId,kind,date,operator}=input;
 if(!Object.hasOwn(movementLabels,kind))throw Error('未知異動類型');
 requireDate(date);const range=monthRange(month);
 if(date<range.start||date>range.end)throw Error('交易日期須在目前所選月份內');
 const batch=kind==='receipt'?data.batches.find(b=>b.id===input.batchId):null;
 if(kind==='receipt'&&!batch)throw Error('請選擇印刷批次');
 const p=data.products.find(p=>p.id===(batch?.productId??input.productId));
 if(!p||p.unit!==unit)throw Error('請選擇相同單位的有效品項');
 if(!data.people.includes(operator))throw Error('請選擇模擬登記人員');
 const e={id,requestId,kind,date,operator,productId:p.id,unit:p.unit,quantity:parseMovementQuantity(input.quantity,kind==='adjustment')};
 if(batch)e.batchId=batch.id;
 if(kind==='issue'||kind==='return'){
  if(!data.stores.some(s=>s.id===input.storeId))throw Error('請選擇有效店家');
  e.storeId=input.storeId;
 }
 if(kind==='adjustment'||kind==='scrap')e.reason=requireText(input.reason,'異動原因');
 // 既有流水處理重送、日期順序、負庫存、超額點收與退回；失敗不修改原狀態。
 return e;
}
// 舊純模型測試仍可直接驗證；六頁同步介面只取白名單命令，不在本機追加。
export function recordMovement(data,input,context){return appendInventoryEntry(data,movementEntry(data,input,context));}
export function movementCommand(data,input,context){
 const {requestId,unit,operator,...e}=movementEntry(data,{...input,requestId:'preview-validation'},context);
 return {type:'stock.move',...e};
}
// 同時顯示目前庫存及所選月份月底庫存，不將兩者混淆。
// 已點收與待點收使用截至目前的流水；歷史明細按日期及單位篩選。
export function stockView(data,{month,unit,storeId='all'}){
 const {start,end}=monthRange(month),actual=replayInventory(data),period=replayInventory({...data,entries:data.entries.filter(e=>e.date<=end)});
 const products=data.products.filter(p=>p.unit===unit);
 const productMap=new Map(products.map(p=>[p.id,p])),storeMap=new Map(data.stores.map(s=>[s.id,s]));
 const balances=products.map(p=>({product:p,current:actual.stock.get(p.id),period:period.stock.get(p.id),canOpen:!data.entries.some(e=>e.productId===p.id)}));
 const batches=data.batches.filter(b=>productMap.has(b.productId)&&b.date<=end).map(b=>({...b,product:productMap.get(b.productId),pending:b.printed-(actual.received.get(b.id)??0)})).filter(b=>b.pending>0);
 // 歷史顯示該筆交易後的實際餘額，店家篩選只影響明細，不改整體庫存。
 const running=new Map(),ledger=[];
 for(const e of data.entries){
  if(!productMap.has(e.productId))continue;
  const delta=movementDelta(e),balance=checkedAdd(running.get(e.productId)??0,delta);running.set(e.productId,balance);
  if(e.date>=start&&e.date<=end&&(storeId==='all'||e.storeId===storeId))ledger.push({...e,delta,balance,product:productMap.get(e.productId),store:storeMap.get(e.storeId)});
 }
 const deliveries=[];
 for(const p of products)for(const s of data.stores){
  if(storeId!=='all'&&storeId!==s.id)continue;
  const net=actual.delivered.get(JSON.stringify([p.id,s.id]))??0;
  if(net>0)deliveries.push({product:p,store:s,net});
 }
 return {balances,batches,ledger:ledger.reverse(),deliveries};
}

// Quick quantity adjustment is a physical-count correction, never a receipt or store issue.
export function quickStockCommand(data,{id,productId,mode,target,reason,operator},{month,unit}){
 const p=data.products.find(p=>p.id===productId&&p.unit===unit);
 if(!p)throw Error('品項或單位不符');
 const current=replayInventory(data).stock.get(productId);
 let delta;
 if(mode==='plus')delta=1;else if(mode==='minus')delta=-1;else if(mode==='set'){
  if(typeof target!=='string'||!/^\d+$/.test(target))throw Error('請輸入非負整數');
  const n=quantity(Number(target),{zero:true});delta=n-current;
 }else throw Error('未知調整方式');
 if(!delta)return null;
 quantity(delta,{signed:true});if(checkedAdd(current,delta)<0)throw Error('庫存不可小於零');
 const {start,end}=monthRange(month);
 const today='2026-12-16'; // fixed fictional inventory clock; never used for real records
 const latest=data.entries.filter(e=>e.productId===productId).map(e=>e.date).sort().at(-1);
 if(today<start||today>end||latest&&latest>today)throw Error('請切至目前月份調整現有庫存');
 return movementCommand(data,{id,kind:'adjustment',productId,date:today,quantity:String(delta),operator,reason:reason?.trim()||'快速盤點數量調整'},{month,unit});
}
