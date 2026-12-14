// 衍生快取測試：同版本不同內容、篩選、重設、失敗及容量上限。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspaceCache} from '../artwork-preview/workspace-cache.js';
test('確認快照內容及篩選變更才重算',()=>{
 const c=createWorkspaceCache(),snapshot={revision:1,state:{entries:[{quantity:2}]}};
 assert.equal(c.accept(snapshot),true);
 let n=0;const get=key=>c.read('dashboard',key,()=>++n);
 assert.equal(get(['2026-12','張']),1);assert.equal(get(['2026-12','張']),1);
 assert.equal(c.accept(JSON.parse(JSON.stringify(snapshot))),false);assert.equal(get(['2026-12','張']),1);
 assert.equal(get(['2026-11','張']),2);
 snapshot.state.entries[0].quantity=3;assert.equal(c.accept(snapshot),true);assert.equal(get(['2026-11','張']),3);
 c.reset();assert.equal(get(['2026-11','張']),4);
});
test('每類只保留一組結果且計算失敗不快取',()=>{
 const c=createWorkspaceCache();c.accept({revision:0});
 for(let i=0;i<100;i++)for(const kind of ['dashboard','stock','demand'])c.read(kind,[i],()=>i);
 assert.equal(c.metrics().slots,3);
 assert.throws(()=>c.read('stock',['bad'],()=>{throw Error('invalid');}),/invalid/);
 assert.equal(c.read('stock',['bad'],()=>7),7);
 assert.equal(c.metrics().stock,101);assert.equal(c.metrics().slots,3);
 assert.throws(()=>c.read('unknown',[],()=>0),/未知/);
});
