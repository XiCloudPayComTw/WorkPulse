// 庫存回歸：點收、出庫、退回、盤點及歷史明細均由同一流水推導。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewData} from '../artwork-preview/data.js';
import {recordMovement,stockView,movementDelta,parseMovementQuantity} from '../artwork-preview/stock.js';
const context={month:'2026-12',unit:'張'};
const entry=(id,kind,quantity,extra={})=>({id,requestId:'req-'+id,kind,quantity,date:'2026-12-10',operator:'模擬美工 A',...extra});
const balance=(d,id)=>stockView(d,context).balances.find(r=>r.product.id===id).current;
// 點收增加、出庫扣除、退回增加；相同請求重送不能重複入帳。
test('庫存流水守恆與重送防護',()=>{
 let d=createPreviewData(),before=balance(d,'p1');
 const receipt=entry('test-in','receipt','10',{batchId:'b-partial'});
 d=recordMovement(d,receipt,context);assert.equal(balance(d,'p1'),before+10);
 assert.equal(recordMovement(d,receipt,context),d);
 assert.throws(()=>recordMovement(d,{...receipt,operator:'模擬美工 B'},context),/conflict/);
 d=recordMovement(d,entry('test-out','issue','6',{productId:'p1',storeId:'store-0'}),context);
 d=recordMovement(d,entry('test-return','return','2',{productId:'p1',storeId:'store-0'}),context);
 assert.equal(balance(d,'p1'),before+6);
 d=recordMovement(d,entry('test-adjust','adjustment','-2',{productId:'p1',reason:'盤點'}),context);
 assert.equal(balance(d,'p1'),before+4);
});
// 不合法異動不能留下任何半成品；使用者需選有效店家、人員、品項與日期。
test('拒絕超額、混單位、無效店家與日期',()=>{
 const d=createPreviewData(),n=d.entries.length;
 assert.throws(()=>recordMovement(d,entry('bad','receipt','81',{batchId:'b-partial'}),context),/exceeds/);
 assert.throws(()=>recordMovement(d,entry('bad','issue','999999',{productId:'p0',storeId:'store-0'}),context),/negative/);
 assert.throws(()=>recordMovement(d,entry('bad','return','999999',{productId:'p0',storeId:'store-0'}),context),/return exceeds/);
 assert.throws(()=>recordMovement(d,entry('bad','issue','1',{productId:'roll',storeId:'store-0'}),context),/相同單位/);
 assert.throws(()=>recordMovement(d,entry('bad','issue','1',{productId:'p0',storeId:'unknown'}),context),/店家/);
 assert.throws(()=>recordMovement(d,entry('bad','adjustment','1',{productId:'p0',reason:'盤點',date:'2026-11-30'}),context),/月份/);
 assert.throws(()=>recordMovement(d,entry('bad','adjustment','1',{productId:'p0',reason:'盤點',date:'2026-12-01'}),context),/backdated/);
 assert.throws(()=>parseMovementQuantity('0'),/quantity/);
 assert.throws(()=>parseMovementQuantity('1.5'),/整數/);
 assert.equal(d.entries.length,n);
});
// 歷史月底與目前餘額不同；店家明細篩選不影響庫存總量。
test('歷史月底、店家淨交付與模擬異動',()=>{
 const d=createPreviewData(),all=stockView(d,context),filtered=stockView(d,{...context,storeId:'store-0'}),old=stockView(d,{month:'2026-07',unit:'張'});
 assert.deepEqual(filtered.balances,all.balances);
 assert.ok(filtered.ledger.every(e=>e.storeId==='store-0'));
 assert.ok(filtered.deliveries.every(e=>e.store.id==='store-0'));
 assert.ok(old.balances.some(r=>r.current!==r.period));
 assert.ok(['receipt','issue','return','scrap','adjustment'].every(k=>all.ledger.some(e=>e.kind===k)));
 assert.equal(movementDelta({kind:'adjustment',quantity:-2}),-2);
 assert.equal(stockView(createPreviewData(true),context).ledger.length,0);
});
