import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyRpcInventory,rpcInventory} from '../scripts/performance/rpc-inventory.mjs';
const fixture=rpcInventory.map(r=>'function '+r.name+'(){ /* fixture */ '+r.guardHint+' ); }\n').join('');
test('清冊覆蓋公開函式且未授予任何委派權限',()=>{
 assert.equal(verifyRpcInventory(fixture).count,rpcInventory.length);
 assert.ok(rpcInventory.every(r=>r.delegation==='not-enabled'));
 assert.equal(verifyRpcInventory(fixture+'function private_(){}\n').count,rpcInventory.length);
});
test('未知、遺漏及重複公開函式一律拒絕',()=>{
 assert.throws(()=>verifyRpcInventory(fixture+'function unknown(){}\n'),/清冊不一致/);
 assert.throws(()=>verifyRpcInventory(fixture.replace(/^.*\n/,'')),/清冊不一致/);
 assert.throws(()=>verifyRpcInventory(fixture+'function doGet(){}\n'),/清冊不一致/);
});
test('守衛線索消失或清冊擅自授權須複查',()=>{
 assert.throws(()=>verifyRpcInventory(fixture.replace('wpSharedExecution_(','removed(')),/守衛線索/);
 assert.throws(()=>verifyRpcInventory(fixture,[{...rpcInventory[0],delegation:'enabled'},...rpcInventory.slice(1)]),/授權狀態/);
});
