// 展示資料工廠：所有數值由正式資料模型的純函式運算，完全虛構。
import {createProject,changeProject,taskProgress,checkedAdd} from '../src/features/artwork/model.js';
import {createProduct,createPrintBatch,appendInventoryEntry,replayInventory} from '../src/features/artwork/inventory.js';
import {summarizeArtwork} from '../src/features/artwork/statistics.js';
// 固定展示月份及計量單位；正式日期與單位設定日後另接資料。
export const months=['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12'];
export const units=['張','卷'];
// 公司可編輯的標準製作項目範例，非公司核定清單。
const templates=[
 {id:'t1',title:'洗衣機操作說明',category:'機台圖貼'},{id:'t2',title:'洗烘衣價格表',category:'店內資訊'},{id:'t3',title:'玻璃門營業時間貼',category:'門面識別'},{id:'t4',title:'會員 QR Code 圖貼',category:'會員系統'},{id:'t5',title:'開幕宣傳海報',category:'行銷文宣'},{id:'t6',title:'玻璃櫥窗圖貼',category:'門面識別'},{id:'t7',title:'烘衣機操作說明',category:'機台圖貼'},{id:'t8',title:'洗滌注意事項',category:'店內資訊'},
 {"id":"t9","title":"店面招牌設計","category":"門面識別"},{"id":"t10","title":"入口營業指引","category":"門面識別"},{"id":"t11","title":"門把推拉標示","category":"門面識別"},{"id":"t12","title":"設備編號貼","category":"機台圖貼"},{"id":"t13","title":"洗劑投放教學","category":"機台圖貼"},{"id":"t14","title":"寵物用品專用機標示","category":"機台圖貼"},{"id":"t15","title":"禁止洗滌物品告示","category":"店內資訊"},{"id":"t16","title":"客服聯絡資訊","category":"店內資訊"},{"id":"t17","title":"設備故障聯絡告示","category":"店內資訊"},{"id":"t18","title":"店內清潔提醒","category":"店內資訊"},{"id":"t19","title":"會員儲值說明","category":"會員系統"},{"id":"t20","title":"會員操作教學","category":"會員系統"},{"id":"t21","title":"集點活動海報","category":"會員系統"},{"id":"t22","title":"開幕優惠傳單","category":"行銷文宣"},{"id":"t23","title":"社群宣傳圖","category":"行銷文宣"},{"id":"t24","title":"店家專屬活動海報","category":"行銷文宣"}
];
// 建立空資料或完整模擬資料，每次呼叫都回傳新狀態。
export function createPreviewData(empty=false,catalog=null){
 if(empty)return {products:[],batches:[],entries:[],stores:[],projects:[],templates:[],people:[]};
 const library=catalog??templates;
 // 模擬人員只供展示，不代表真實員工或登入角色。
 const people=['模擬美工 A','模擬美工 B','模擬印刷 C'];
 const stores=Array.from({length:6},(_,i)=>({id:'store-'+i,name:'示範洗衣店 '+String.fromCharCode(65+i)}));
// 依製作項目建立不同規格的印刷 SKU。
 const products=[...library.slice(0,5).map((t,i)=>createProduct({id:'p'+i,sku:'ART-'+(101+i),familyId:t.id,name:t.title,unit:'張',specification:['A4','A3','20×10 cm','A5','A2'][i],material:i===4?'銅版紙':'防水貼紙',version:'1'})),createProduct({id:'roll',sku:'ART-201',familyId:library[5].id,name:catalog?library[5].title:'玻璃櫥窗圖貼',unit:'卷',specification:'30 cm',material:'霧面 PVC',version:'1'})];
// 逐月生成印刷批次、收貨及店家出庫，透過流水檢查庫存。
 let state={products,batches:[],entries:[]};
 for(const [mi,month] of months.entries()){
  for(const [pi,p] of products.entries()){
   const n=p.unit==='張'?100+mi*20+pi*10:10+mi*2;
   const batch=createPrintBatch({id:'b-'+mi+'-'+pi,productId:p.id,date:month+'-02',planned:n,printed:n,vendor:['模擬印刷廠 A','模擬印刷廠 B'][pi%2]});
   state={...state,batches:[...state.batches,batch]};
   const add=(kind,quantity,suffix,extra)=>{const id=batch.id+'-'+suffix;state=appendInventoryEntry(state,{id,requestId:'req-'+id,date:month+'-03',productId:p.id,unit:p.unit,kind,quantity,operator:people[(mi+pi)%people.length],...extra});};
   add('receipt',n,'in',{batchId:batch.id});
   for(let si=0;si<Math.min(stores.length,2+(pi+mi)%4);si++)add('issue',p.unit==='張'?10+mi*3+pi:1,'out-'+si,{storeId:stores[si].id});
  }
 }
// 模擬四個案件的不同任務數與完成程度，保留各案快照。
 const projects=stores.slice(0,4).map((store,i)=>{
  let p=createProject({id:'project-'+i,storeId:store.id,title:store.name,date:'2026-12-01',dueDate:'2026-12-28'});
  for(const [j,t] of library.slice(0,[8,12,20,24][i]).entries()){
   const id=p.id+'-'+j;
   p=changeProject(p,p.revision,{type:'add',id,template:t});
   if(j<[2,7,15,24][i])p=changeProject(p,p.revision,{type:'complete',id,done:true});
  }
  return {...p,previewOwner:people[i%people.length]};
 });
 // 加入待印刷與部分點收情境，方便驗收不同狀態而不需要人工輸入。
 state={...state,batches:[...state.batches,createPrintBatch({id:'b-wait',productId:'p0',date:'2026-12-09',planned:300,printed:0,vendor:'模擬印刷廠 A'}),createPrintBatch({id:'b-partial',productId:'p1',date:'2026-12-09',planned:160,printed:160,vendor:'模擬印刷廠 B'})]};
 state=appendInventoryEntry(state,{id:'b-partial-in',requestId:'req-b-partial-in',date:'2026-12-10',productId:'p1',unit:'張',kind:'receipt',quantity:80,batchId:'b-partial',operator:people[2]});
 // 模擬同店不同日期再次領取，與同日拆單區分。
 for(const [id,productId,storeId,n] of [['repeat-a','p0','store-0',8],['repeat-b','p1','store-0',6]]){
  state=appendInventoryEntry(state,{id,requestId:'req-'+id,date:'2026-12-10',productId,kind:'issue',quantity:n,unit:'張',storeId,operator:people[1]});
 }
 // 模擬店家退回、損壞報廢與盤點增減，讓交易頁及淨出庫統計都有真實操作情境。
 for(const [id,productId,kind,quantity,extra] of [['sim-return','p0','return',5,{storeId:'store-0'}],['sim-scrap','p0','scrap',3,{reason:'模擬印刷破損'}],['sim-adjust-up','p1','adjustment',4,{reason:'模擬盤點多出'}],['sim-adjust-down','p2','adjustment',-2,{reason:'模擬盤點短少'}]]){
  state=appendInventoryEntry(state,{id,requestId:'req-'+id,date:'2026-12-10',productId,kind,quantity,unit:'張',operator:people[0],...extra});
 }
 // 建立低庫存示範：開幕海報大量配送後僅剩 10 張，讓補印參考不只有零值。
 const available=replayInventory(state).stock.get('p4');
 if(available>10)state=appendInventoryEntry(state,{id:'sim-low-stock',requestId:'req-sim-low-stock',date:'2026-12-10',productId:'p4',kind:'issue',quantity:available-10,unit:'張',storeId:'store-5',operator:people[2]});
 return {...state,stores,projects,people,templates:library.map(({id,title,category})=>({id,title,category}))};
}
// 將月份轉成起訖日，包含該月最後一天。
export function monthRange(month){
 if(typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||Number(month.slice(0,4))<1000)throw Error('invalid preview month');
 const [y,m]=month.split('-').map(Number);
 return {start:month+'-01',end:month+'-'+String(new Date(Date.UTC(y,m,0)).getUTCDate()).padStart(2,'0')};
}
// 雲端驗收以選定月份往前六個月，不受固定展示月份限制。
export function workspacePeriods(month){monthRange(month);const [y,m]=month.split('-').map(Number);return Array.from({length:6},(_,i)=>new Date(Date.UTC(y,m-1+i-5,1)).toISOString().slice(0,7));}
// 依月份及單位計算儀表板、趨勢、交易及案件狀態。
export function dashboard(data,{month,unit}){
 if(!units.includes(unit))throw Error('invalid unit');
 const period=monthRange(month),eligibleStoreIds=data.stores.map(s=>s.id);
 const rowsFor=m=>summarizeArtwork(data,{...monthRange(m),eligibleStoreIds}).filter(r=>r.unit===unit);
 const sum=(rows,key)=>rows.reduce((n,r)=>checkedAdd(n,r[key]),0);
 // 所選月份同時供指標與趨勢使用，避免同一期間重複統計。
 const productMap=new Map(data.products.map(p=>[p.id,p]));
 const selectedRows=rowsFor(month),rows=selectedRows.map(r=>({...r,product:productMap.get(r.productId)}));
 const projects=data.projects.map(p=>({...p,progress:taskProgress(p)}));
 const periods=data.periods??months;
 const trends=periods.slice(0,periods.indexOf(month)+1).map(m=>{const r=m===month?selectedRows:rowsFor(m);return {month:m,printed:sum(r,'printed'),issued:sum(r,'netIssued')};});
 const activities=data.entries.filter(e=>e.unit===unit&&e.date>=period.start&&e.date<=period.end).slice(-6).reverse().map(e=>({...e,product:data.products.find(p=>p.id===e.productId),store:data.stores.find(s=>s.id===e.storeId)}));
 const batches=data.batches.filter(b=>b.date>=period.start&&b.date<=period.end&&rows.some(r=>r.productId===b.productId)).map(b=>({...b,product:data.products.find(p=>p.id===b.productId)}));
 return {rows,projects,trends,activities,batches,active:projects.filter(p=>p.progress.percent!==100).length,printed:sum(rows,'printed'),issued:sum(rows,'netIssued'),stock:sum(rows,'stock'),hasData:rows.length>0};
}
