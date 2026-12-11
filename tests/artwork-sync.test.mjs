// 同步控制器測試：使用真實交易核心的記憶體替身，不連線。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyncDemo} from '../artwork-preview/sync-demo.js';
import {createArtworkSync} from '../src/features/artwork/sync.js';
import {replayInventory} from '../src/features/artwork/inventory.js';
const stock=v=>replayInventory(v.confirmed.state).stock.get('p1');
const issue=id=>({type:'stock.move',id,productId:'p1',storeId:'s1',date:'2026-12-10',kind:'issue',quantity:2});
// 送出前斷線保留原 ID，不允許其他交易或刷新，重送才正式扣庫存。
test('送出前斷線及原請求重送',async()=>{
 const d=createSyncDemo(),c=d.client();await c.refresh();const n=d.eventCount();
 d.fault('offline');const v=await c.submit(issue(d.nextId()));assert.equal(v.status,'uncertain');assert.equal(stock(v),10);assert.equal(d.eventCount(),n);
 await assert.rejects(c.refresh(),/原始交易/);await assert.rejects(c.submit(issue(d.nextId())),/最新/);
 const request=v.pending.requestId;const done=await c.retry();assert.equal(done.status,'ready');assert.equal(stock(done),8);assert.equal(d.eventCount(),n+1);assert.equal(done.pending,null);
 assert.ok(request.startsWith('sync-preview-'));
});
// 寫入後回應遺失，本機不猜測成功；另一人後續寫入後仍可確認原請求。
test('回應遺失與後續交易不重複扣庫存',async()=>{
 const d=createSyncDemo(),c=d.client();await c.refresh();const n=d.eventCount();
 d.fault('lost');const v=await c.submit(issue(d.nextId()));assert.equal(v.status,'uncertain');assert.equal(stock(v),10);assert.equal(d.eventCount(),n+1);
 d.otherIssue();const done=await c.retry();assert.equal(stock(done),7);assert.equal(d.eventCount(),n+2);assert.match(done.message,/未重複/);
});
// 版本衝突明確拒絕，必須讀取最新資料後才可由人員重新提交。
test('版本衝突不自動改版重送',async()=>{
 const d=createSyncDemo(),c=d.client();await c.refresh();d.otherIssue();const n=d.eventCount();
 const v=await c.submit(issue(d.nextId()));assert.equal(v.status,'rejected');assert.equal(v.rejected.code,'conflict');assert.equal(stock(v),10);assert.equal(v.pending,null);assert.equal(d.eventCount(),n);
 await assert.rejects(c.submit(issue(d.nextId())),/最新/);await c.refresh();assert.equal(stock(c.view()),9);
 assert.equal(stock(await c.submit(issue(d.nextId()))),7);
});
// 非法確認回應與讀取倒退拒絕；呼叫端取得的快照及請求皆為複本。
test('不符原請求的回應與快照倒退不採信',async()=>{
 const d=createSyncDemo(),source=d.client();await source.refresh();const initial=source.view().confirmed;
 let sent,resolve;
 const c=createArtworkSync({transport:{read:async()=>initial,execute:input=>{sent=input;return new Promise(r=>{resolve=r;});}},newRequestId:()=> 'test-request-001'});
 await c.refresh();const exposed=c.view();exposed.confirmed.state.products.length=0;assert.equal(c.view().confirmed.state.products.length,1);
 const task=c.submit(issue('out'));await assert.rejects(c.retry(),/進行中/);
 sent.command.quantity=999;resolve({kind:'committed',requestId:'wrong',committedRevision:initial.revision+1,deduplicated:false,...initial});
 assert.equal((await task).status,'uncertain');assert.equal(c.view().pending.command.quantity,2);
});
// 任務完成亦需伺服器確認，不改變庫存。
test('任務完成使用相同確認流程',async()=>{
 const d=createSyncDemo(),c=d.client();await c.refresh();const p=c.view().confirmed.state.projects[0];
 const v=await c.submit({type:'task.complete',projectId:p.id,revision:p.revision,id:'task2',done:true});
 assert.equal(v.status,'ready');assert.equal(v.confirmed.state.projects[0].tasks[1].done,true);assert.equal(stock(v),10);
});

// 讀取失敗或較舊版本不得覆蓋已確認的快照；恢復讀取後才重新開放操作。
test('讀取倒退與讀取失敗保留確認資料',async()=>{
 const d=createSyncDemo(),source=d.client();await source.refresh();const initial=source.view().confirmed;
 let reply=initial,fail=false;
 const c=createArtworkSync({transport:{read:async()=>{if(fail)throw Error('offline');return reply;},execute:async()=>{throw Error('not expected');}},newRequestId:()=> 'test-request-002'});
 await c.refresh();reply={...initial,revision:initial.revision-1};
 assert.equal((await c.refresh()).status,'read-error');assert.equal(c.view().confirmed.revision,initial.revision);
 fail=true;assert.equal((await c.refresh()).status,'read-error');assert.equal(stock(c.view()),10);
 await assert.rejects(c.submit(issue('out')),/最新/);
 fail=false;reply=initial;assert.equal((await c.refresh()).status,'ready');
});
// 重送使用完整原始命令與請求 ID；外部修改回傳的 pending 複本不影響交易。
test('重送不得更換識別碼或修改命令',async()=>{
 const d=createSyncDemo(),source=d.client();await source.refresh();const initial=source.view().confirmed;
 const sent=[];
 const c=createArtworkSync({transport:{read:async()=>initial,execute:async input=>{sent.push(JSON.stringify(input));if(sent.length===1)throw Error('offline');return {kind:'rejected',code:'invalid',requestId:input.requestId};}},newRequestId:()=> 'test-request-003'});
 await c.refresh();const command=issue('out'),v=await c.submit(command);
 command.quantity=999;v.pending.command.quantity=888;v.pending.requestId='changed';
 await c.retry();assert.equal(sent.length,2);assert.equal(sent[0],sent[1]);assert.equal(c.view().status,'rejected');
 assert.equal(c.view().rejected.request.command.quantity,2);assert.equal(c.view().pending,null);
});
