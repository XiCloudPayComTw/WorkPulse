// 需求統計回歸：採用去重、月份與單位隔離、補印參考限制。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewData} from '../artwork-preview/data.js';
import {demandAnalysis,replenishment} from '../artwork-preview/demand.js';
import {summarizeArtwork} from '../src/features/artwork/statistics.js';
// 與原統計核對，重複領取須有不同出庫日期。
test('需求排行與既有淨出庫及採用率一致',()=>{
 const d=createPreviewData(),rows=demandAnalysis(d,{month:'2026-12',unit:'張'});
 const old=summarizeArtwork(d,{start:'2026-12-01',end:'2026-12-31',eligibleStoreIds:d.stores.map(s=>s.id)});
 for(const r of rows){const a=old.find(x=>x.productId===r.product.id);assert.equal(r.current.net,a.netIssued);assert.equal(r.current.adopted,a.adoptedStores);assert.equal(r.current.rate,a.adoptionRate);assert.equal(r.stock,a.stock);assert.equal(r.current.gross-r.current.returned,r.current.net);}
 assert.equal(rows.find(r=>r.product.id==='p0').current.repeat,1);
 const low=rows.find(r=>r.product.id==='p4');assert.equal(low.stock,10);assert.ok(low.suggestion.quantity>0);
 assert.equal(demandAnalysis(d,{month:'2026-12',unit:'卷'}).length,1);
 assert.equal(demandAnalysis(createPreviewData(true),{month:'2026-12',unit:'張'}).length,0);
});
// 三期平均向上取整，扣除月底庫存及已印待點收。
test('補印參考不使用不完整或負值歷史',()=>{
 const h=[10,11,12].map(net=>({known:true,net}));
 assert.deepEqual(replenishment(h,3,2),{target:11,quantity:6});
 assert.deepEqual(replenishment(h,20,0),{target:11,quantity:0});
 assert.equal(replenishment(h.slice(1),0,0),null);
 assert.equal(replenishment([{known:false,net:0},...h.slice(1)],0,0),null);
 assert.equal(replenishment([{known:true,net:-1},...h.slice(1)],0,0),null);
 const d=createPreviewData();assert.ok(demandAnalysis(d,{month:'2026-07',unit:'張'}).every(r=>r.growth===null&&r.suggestion===null));
 assert.equal(demandAnalysis(d,{month:'2026-12',unit:'張'}).find(r=>r.product.id==='p1').pending,80);
});
// 歷史月份不得帶入後續交易。
test('歷史月份以截止日為準',()=>{
 const d=createPreviewData(),r=demandAnalysis(d,{month:'2026-08',unit:'張'}).find(r=>r.product.id==='p1');
 assert.equal(r.history.length,2);assert.equal(r.pending,0);
 assert.equal(r.delta,r.current.net-r.previous.net);assert.equal(r.growth,r.delta/r.previous.net);
});
