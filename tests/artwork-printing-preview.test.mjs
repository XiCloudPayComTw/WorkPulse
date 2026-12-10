// 驗證印刷數量與庫存分離、SKU 唯一、模擬情境完整。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewData,dashboard} from '../artwork-preview/data.js';
import {addPrintProduct,addPrintBatch,setPrintedQuantity,printRows,parsePrintQuantity} from '../artwork-preview/printing.js';
import {replayInventory} from '../src/features/artwork/inventory.js';
test('品項與批次登記不直接變更庫存',()=>{
 let d=createPreviewData();const p={id:'new',sku:'TEST',familyId:'t1',name:'測試品',unit:'張',specification:'A4',material:'防水紙',version:'1'};
 d=addPrintProduct(d,p);assert.equal(replayInventory(d).stock.get('new'),0);
 assert.throws(()=>addPrintProduct(d,{...p,id:'other',sku:'test'}),/已存在/);
 d=addPrintBatch(d,{id:'new-batch',productId:'new',date:'2026-12-10',planned:100,printed:40,vendor:'模擬印刷廠'});
 assert.equal(replayInventory(d).stock.get('new'),0);
 d=setPrintedQuantity(d,'new-batch',55);assert.equal(d.batches.at(-1).printed,55);assert.equal(replayInventory(d).stock.get('new'),0);
 assert.throws(()=>setPrintedQuantity(d,'b-partial',79),/exceeds/);
 assert.throws(()=>parsePrintQuantity(''),/整數/);assert.throws(()=>parsePrintQuantity('1.5'),/整數/);
 assert.equal(parsePrintQuantity('0'),0);
});
test('自動模擬資料含多種案件進度、待印刷與部分點收',()=>{
 const d=createPreviewData(),v=dashboard(d,{month:'2026-12',unit:'張'}),r=printRows(d,v.batches);
 assert.equal(d.people.length,3);assert.equal(d.projects.at(-1).tasks.length,24);
 assert.equal(v.active,3);assert.equal(r.find(x=>x.id==='b-wait').printed,0);
 assert.equal(r.find(x=>x.id==='b-partial').pending,80);
 assert.ok(d.products.every(p=>p.material));assert.ok(d.entries.length>100);
});
