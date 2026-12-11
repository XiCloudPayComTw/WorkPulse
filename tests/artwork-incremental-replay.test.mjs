// 增量重播對照：同一套業務規則、同一流水，必須與完整重播的每個合法前綴一致。
import test from 'node:test';
import assert from 'node:assert/strict';
import {replayArtworkEvents,replayArtworkEventsReference,createArtworkService} from '../src/features/artwork/service.js';
import {createInventoryReplay,replayInventory} from '../src/features/artwork/inventory.js';
import {capacityFixture} from '../scripts/performance/artwork-capacity-fixture.mjs';
import {workspaceSeed} from '../artwork-preview/workspace-sync.js';
const compare=events=>assert.deepEqual(replayArtworkEvents(events),replayArtworkEventsReference(events));
// 完整六頁種子涵蓋不同 SKU、店家、批次及六種交易；額外核對大容量交替流水。
test('增量重播與原完整路徑狀態及請求索引一致',()=>{
 const seed=workspaceSeed();
 for(let n=0;n<=seed.length;n+=17)compare(seed.slice(0,n));
 compare(seed);compare(capacityFixture(1000));
});
// 失敗前綴不可由後續合法交易掩蓋，包括超發、退回、日期及重複識別碼。
test('兩種重播均拒絕非法歷史前綴',()=>{
 for(const change of [
  e=>{e[4].input.command.quantity=101;},
  e=>{e[4].input.command.kind='return';},
  e=>{e[4].input.command.date='2026-11-30';},
  e=>{e[5].input.command.id=e[4].input.command.id;},
  e=>{e[5].input.requestId=e[4].input.requestId;},
  e=>{e[4].input.command.storeId='missing';},
  e=>{e[4].input.command.quantity=Number.MAX_SAFE_INTEGER+1;}
 ]){
  const events=capacityFixture(6);change(events);
  assert.throws(()=>replayArtworkEventsReference(events));assert.throws(()=>replayArtworkEvents(events));
 }
});
// 印刷量的中途修訂必須重建索引，不能採最終批次量回頭允許早先非法點收。
test('批次修訂與中途新增品項重建索引',()=>{
 const events=capacityFixture(4);
 const add=command=>events.push({revision:events.length+1,actor:'perf@example.test',occurredAt:'2026-12-11T00:00:00Z',input:{companyId:'jie',requestId:'mixed-test-'+(events.length+1),expectedRevision:events.length,command}});
 add({type:'batch.add',id:'b',productId:'p',date:'2026-12-02',planned:10,printed:10});
 add({type:'stock.move',id:'in',productId:'p',batchId:'b',kind:'receipt',date:'2026-12-02',quantity:8});
 add({type:'batch.printed',id:'b',printed:20});
 add({type:'stock.move',id:'in2',productId:'p',batchId:'b',kind:'receipt',date:'2026-12-02',quantity:12});
 add({type:'product.add',id:'p2',familyId:'t',sku:'PERF-2',name:'另一品項',unit:'張',specification:'A5',version:'1'});
 add({type:'stock.move',id:'open2',productId:'p2',kind:'opening',date:'2026-12-02',quantity:4});
 compare(events);assert.equal(replayInventory(replayArtworkEvents(events).state).stock.get('p'),120);
 const invalid=JSON.parse(JSON.stringify(events));invalid[5].input.command.quantity=11;invalid[7].input.command.quantity=9;
 assert.throws(()=>replayArtworkEvents(invalid),/receipt exceeds/);assert.throws(()=>replayArtworkEventsReference(invalid),/receipt exceeds/);
});
// 驗證失敗時索引不得留下部分更新；結果 Map 的外部修改也不得污染索引。
test('單次庫存索引失敗原子性與結果複本',()=>{
 const state=replayArtworkEvents(capacityFixture(4)).state,index=createInventoryReplay(state);
 const entry={id:'x',requestId:'test-index-x',productId:'p',unit:'張',storeId:'s',kind:'issue',date:'2026-12-02',quantity:101};
 assert.throws(()=>index.append(entry),/negative stock/);
 assert.equal(index.result().stock.get('p'),100);assert.equal(index.result().delivered.size,0);
 index.append({...entry,quantity:2});
 const exposed=index.result();exposed.stock.set('p',999);
 assert.equal(index.result().stock.get('p'),98);
 assert.throws(()=>index.append({...entry,quantity:2}),/duplicate/);
});
