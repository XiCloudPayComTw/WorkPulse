// 印刷與品項管理：使用既有純資料模型驗證，不直接寫入庫存或正式資料庫。
import {createProduct,createPrintBatch,replayInventory} from '../src/features/artwork/inventory.js';
import {requireText,requireId} from '../src/features/artwork/model.js';
// 新品項使用穩定識別碼、SKU、規格與單位；不覆寫已存在的歷史品項。
export function addPrintProduct(data,input){
 const product=createProduct(input);
 if(data.products.some(p=>p.id===product.id||p.sku.toUpperCase()===product.sku.toUpperCase()))throw Error('品項編號或 SKU 已存在');
 if(!data.templates.some(t=>t.id===product.familyId))throw Error('請選擇對應的製作項目');
 const next={...data,products:[...data.products,product]};
 replayInventory(next);
 return next;
}
// 印刷批次可先登記預計量（實印為零），實印量不等同收貨量。
export function addPrintBatch(data,input){
 const batch=createPrintBatch(input);
 if(data.batches.some(b=>b.id===batch.id))throw Error('印刷批次編號已存在');
 if(!data.products.some(p=>p.id===batch.productId))throw Error('找不到印刷品項');
 const next={...data,batches:[...data.batches,batch]};
 replayInventory(next);
 return next;
}
// 更新實際印刷量，禁止低於已點收數量；保留原批次日期及品項。
export function setPrintedQuantity(data,id,printed){
 const prior=data.batches.find(b=>b.id===id);
 if(!prior)throw Error('找不到印刷批次');
 const next={...data,batches:data.batches.map(b=>b.id===id?createPrintBatch({...b,printed}):b)};
 replayInventory(next);
 return next;
}
// 點收數量由交易流水推導，不以手動填入的庫存欄位替代。
export function printRows(data,batches){
 const {received}=replayInventory(data);
 return batches.map(b=>({...b,received:received.get(b.id)??0,pending:b.printed-(received.get(b.id)??0)}));
}
// 必填數量欄位不能讓空字串被 JavaScript 自動轉成 0。
export function parsePrintQuantity(value){
 if(typeof value!=='string'||!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value)))throw Error('請輸入有效的非負整數數量');
 return Number(value);
}
