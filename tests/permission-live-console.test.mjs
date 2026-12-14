import test from 'node:test';import assert from 'node:assert/strict';
import {createLivePermissionConsole,gasPermissionTransport} from '../candidates/permissions/live-console.mjs';
const member={companyId:'jie',employeeId:'e1',active:true,roles:['artwork-editor'],grants:[]},scope='a'.repeat(64);
const data=(revision=0,s=scope)=>({ok:true,scope:s,revision,memberships:[member],audit:[]});
test('未知回應保留原請求及範圍，禁止重讀與新保存',async()=>{
 const calls=[];let reads=0;
 const c=createLivePermissionConsole({requestId:()=> 'permission-request-1',transport:{read:async()=>{reads++;return data();},save:async(i,s)=>{calls.push([i,s]);if(calls.length===1)throw Error('lost');return {ok:true,replayed:true,revision:1};}}});
 await c.read();assert.equal((await c.save({...member,active:false})).phase,'uncertain');
 await c.read();await c.save(member);assert.equal(reads,1);assert.equal(calls.length,1);
 assert.equal((await c.retry()).phase,'committed');assert.deepEqual(calls[0],calls[1]);
});
test('衝突需重新讀取，資料範圍變更拒絕沿用',async()=>{
 let current=data();const c=createLivePermissionConsole({requestId:()=> 'permission-request-2',transport:{read:async()=>current,save:async()=>({ok:false,reason:'revision-conflict'})}});
 await c.read();assert.equal((await c.save(member)).phase,'conflict');current=data(1,'b'.repeat(64));assert.equal((await c.read()).phase,'scope-changed');assert.equal((await c.save(member)).phase,'scope-changed');
});
test('GAS transport 僅呼叫指定兩個 RPC，失敗不得當成功',async()=>{
 let ok,bad;const runner={withSuccessHandler(fn){ok=fn;return this;},withFailureHandler(fn){bad=fn;return this;},wpArtworkLabPermissionRead(){ok(data());},wpArtworkLabPermissionSave(){bad('private');}};
 const t=gasPermissionTransport(runner);assert.equal((await t.read()).scope,scope);await assert.rejects(t.save({},scope),/rpc-unavailable/);
});
