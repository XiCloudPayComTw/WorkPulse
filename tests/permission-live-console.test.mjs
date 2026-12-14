import test from 'node:test';import assert from 'node:assert/strict';
import {createLivePermissionConsole,gasPermissionTransport} from '../candidates/permissions/live-console.mjs';
import {createPermissionJournal,JOURNAL_KEY} from '../candidates/permissions/permission-journal.mjs';
function fixture(){
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const locks={request:async(k,o,fn)=>fn()};return {storage,locks,journal:createPermissionJournal({storage,locks})};
}
const member={companyId:'jie',employeeId:'e1',active:true,roles:['artwork-editor'],grants:[]},scope='a'.repeat(64);
const data=(revision=0,s=scope)=>({ok:true,scope:s,revision,memberships:[member],audit:[]});
test('未知回應保留原請求及範圍，禁止重讀與新保存',async()=>{
 const calls=[];let reads=0;
 const c=createLivePermissionConsole({journal:fixture().journal,requestId:()=> 'permission-request-1',transport:{read:async()=>{reads++;return data();},save:async(i,s)=>{calls.push([i,s]);if(calls.length===1)throw Error('lost');return {ok:true,replayed:true,revision:1};}}});
 await c.read();assert.equal((await c.save({...member,active:false})).phase,'uncertain');
 await c.read();await c.save(member);assert.equal(reads,1);assert.equal(calls.length,1);
 assert.equal((await c.retry()).phase,'committed');assert.deepEqual(calls[0],calls[1]);
});
test('衝突需重新讀取，資料範圍變更拒絕沿用',async()=>{
 let current=data();const c=createLivePermissionConsole({journal:fixture().journal,requestId:()=> 'permission-request-2',transport:{read:async()=>current,save:async()=>({ok:false,reason:'revision-conflict'})}});
 await c.read();assert.equal((await c.save(member)).phase,'conflict');current=data(1,'b'.repeat(64));assert.equal((await c.read()).phase,'scope-changed');assert.equal((await c.save(member)).phase,'scope-changed');
});
test('GAS transport 僅呼叫指定兩個 RPC，失敗不得當成功',async()=>{
 let ok,bad;const runner={withSuccessHandler(fn){ok=fn;return this;},withFailureHandler(fn){bad=fn;return this;},wpArtworkLabPermissionRead(){ok(data());},wpArtworkLabPermissionSave(){bad('private');}};
 const t=gasPermissionTransport(runner);assert.equal((await t.read()).scope,scope);await assert.rejects(t.save({},scope),/rpc-unavailable/);
});

test('重新開啟只恢復原命令，重送暫時拒絕不能清除未知結果',async()=>{
 const h=fixture(),calls=[];let reads=0;
 const transport={read:async()=>{reads++;return data();},save:async(i,s)=>{calls.push([i,s]);if(calls.length===1)throw Error('lost');if(calls.length===2)return {ok:false,reason:'lock-busy'};return {ok:true,replayed:true,revision:1};}};
 const make=()=>createLivePermissionConsole({journal:h.journal,requestId:()=> 'permission-request-reload',transport});
 const c=make();await c.read();await c.save({...member,active:false});const d=make();
 assert.equal((await d.read()).phase,'uncertain');assert.equal(reads,1);assert.equal(calls.length,1);
 assert.equal((await d.retry()).phase,'uncertain');assert.notEqual(h.storage.getItem(JOURNAL_KEY),null);
 assert.equal((await d.retry()).phase,'committed');assert.equal(h.storage.getItem(JOURNAL_KEY),null);assert.deepEqual(calls[0],calls[2]);
});
test('儲存或鎖不可用、日誌損毀時不得送出新請求',async()=>{
 for(const kind of ['write','locks','corrupt']){
  const h=fixture();let saves=0;if(kind==='write')h.storage.setItem=()=>{throw Error('quota');};if(kind==='corrupt')h.storage.setItem(JOURNAL_KEY,'broken');
  const journal=createPermissionJournal({storage:h.storage,locks:kind==='locks'?null:h.locks});
  const c=createLivePermissionConsole({journal,requestId:()=> 'permission-request-block',transport:{read:async()=>data(),save:async()=>{saves++;return {ok:true,revision:1};}}});
  await c.read();await c.save(member);assert.equal(c.status().phase,'storage-blocked');assert.equal(saves,0);
 }
});
test('另一分頁完成後舊頁面不得再送原命令',async()=>{
 const h=fixture();let saves=0;const transport={read:async()=>data(),save:async()=>{saves++;if(saves===1)throw Error('lost');return {ok:true,replayed:true,revision:1};}};
 const make=()=>createLivePermissionConsole({journal:h.journal,requestId:()=> 'permission-request-tabs',transport});
 const a=make(),b=make();await a.read();await a.save(member);await b.read();await b.retry();
 assert.equal((await a.retry()).phase,'read-required');assert.equal(saves,2);
});
