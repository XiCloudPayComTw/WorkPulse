// 隔離前端持久日誌驗收：共用記憶體儲存與 Web Locks 替身，真候選伺服器核心。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createArtworkService} from '../src/features/artwork/service.js';
import {createArtworkPendingJournal,createArtworkRecoverySync} from '../src/features/artwork/recovery-sync.js';
const scope='a'.repeat(64);
function harness(){
 const data=new Map(),held=new Set(),events=[],sent=[];
 let failSave=false,failClear=false,lose=false,offline=false,serial=0,gate=null;
 const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(failSave)throw Error('儲存失敗');data.set(k,v);},removeItem(k){if(failClear)throw Error('清除失敗');data.delete(k);}};
 const locks={async request(key,opts,fn){assert.equal(opts.ifAvailable,true);if(held.has(key))return fn(null);held.add(key);try{return await fn({name:key});}finally{held.delete(key);}}};
 const service=createArtworkService({authorize:()=> 'lab@example.test',withLock:fn=>fn(),readEvents:()=>events,appendEvent:e=>events.push(e),now:()=> '2026-12-11T00:00:00Z'});
 const transport={read:async()=>service.read({}),async execute(input){
  sent.push(JSON.stringify(input));if(gate)await gate;
  if(offline)throw Error('offline');
  const result=service.execute({},input,{structured:true});
  if(lose)throw Error('lost');
  return {kind:'committed',...result};
 }};
 const open=(s=scope)=>createArtworkRecoverySync({storage,locks,scope:s,transport,newRequestId:()=> 'recovery-test-'+(++serial)});
 return {storage,locks,data,events,sent,open,journal:createArtworkPendingJournal({storage,scope}),saveFail:v=>{failSave=v;},clearFail:v=>{failClear=v;},lose:v=>{lose=v;},offline:v=>{offline=v;},gate:v=>{gate=v;}};
}
const command={type:'store.add',id:'s1',name:'虛構測試店'};
// 已寫入但回應遺失，重新建立控制器不自動重送，原 ID 手動重送只確認一次。
test('關閉重開恢復原請求與已提交交易',async()=>{
 const h=harness(),a=await h.open();await a.refresh();h.lose(true);
 const result=await a.submit(command);assert.equal(result.status,'uncertain');assert.equal(h.events.length,1);
 const original=h.journal.load();assert.deepEqual(original,result.pending);
 const b=await h.open();assert.equal(b.view().status,'uncertain');assert.equal(b.view().confirmed,null);assert.equal(h.sent.length,1);
 await assert.rejects(b.refresh(),/原始交易/);await assert.rejects(b.submit(command),/最新/);
 h.lose(false);const done=await b.retry();assert.equal(done.status,'ready');assert.equal(h.events.length,1);assert.equal(h.sent[0],h.sent[1]);assert.equal(h.journal.load(),null);
});
// 尚未送達的請求重新開啟也使用原命令；確定拒絕才清除，不自動重新提交。
test('離線重開及版本衝突後重新讀取',async()=>{
 const h=harness(),a=await h.open();await a.refresh();h.offline(true);await a.submit(command);
 assert.equal(h.events.length,0);
 const b=await h.open();h.offline(false);assert.equal((await b.retry()).status,'ready');assert.equal(h.events.length,1);
 await assert.rejects(a.retry(),/其他分頁/);
 const c=await h.open();await c.refresh();h.offline(true);await c.submit({type:'store.add',id:'s2',name:'另一店'});
 // 模擬另一裝置先提交，而不是清除本機日誌。
 const other=await h.open('b'.repeat(64));await other.refresh();h.offline(false);await other.submit({type:'store.add',id:'s3',name:'第三店'});
 const d=await h.open();assert.equal((await d.retry()).status,'rejected');assert.equal(h.journal.load(),null);assert.equal(h.events.length,2);
 assert.equal((await d.refresh()).confirmed.revision,2);
});
// 保存失敗前不送 RPC，清除失敗時仍保留原始請求，不允許新寫入。
test('儲存故障拒絕送出及清除故障保持未知',async()=>{
 const h=harness(),a=await h.open();await a.refresh();h.saveFail(true);
 await assert.rejects(a.submit(command),/儲存失敗/);assert.equal(h.sent.length,0);assert.equal(h.events.length,0);
 h.saveFail(false);h.clearFail(true);assert.equal((await a.submit(command)).status,'uncertain');assert.equal(h.events.length,1);assert.ok(h.journal.load());
 h.clearFail(false);const b=await h.open();assert.equal((await b.retry()).status,'ready');assert.equal(h.events.length,1);
});
// 多分頁同時操作時不覆寫原請求，先檢查鎖，再檢查其他分頁的日誌。
test('跨分頁鎖與待確認日誌競爭',async()=>{
 const h=harness(),a=await h.open(),b=await h.open();await a.refresh();await b.refresh();
 let release;h.gate(new Promise(r=>{release=r;}));h.lose(true);
 const task=a.submit(command);await assert.rejects(b.submit(command),/另一分頁/);
 release();await task;await assert.rejects(b.submit(command),/其他分頁/);assert.equal(h.sent.length,1);
 h.gate(null);h.lose(false);const c=await h.open();await c.retry();assert.equal(h.events.length,1);
});
// 不支援 Web Locks、損毀日誌與錯誤範圍均拒絕；不自動刪除資料。
test('日誌損毀、範圍隔離及缺少瀏覽器能力',async()=>{
 const h=harness();
 await assert.rejects(createArtworkRecoverySync({storage:h.storage,scope}),/跨分頁/);
 h.data.set(h.journal.key,'{bad');await assert.rejects(h.open(),/損毀/);assert.equal(h.data.get(h.journal.key),'{bad');
 const other=await h.open('b'.repeat(64));assert.equal(other.view().pending,null);
 h.data.set(h.journal.key,JSON.stringify({version:1,scope:'b'.repeat(64),request:{companyId:'jie',requestId:'recovery-test-1',expectedRevision:0,command}}));
 await assert.rejects(h.open(),/範圍/);assert.equal(h.sent.length,0);
});
