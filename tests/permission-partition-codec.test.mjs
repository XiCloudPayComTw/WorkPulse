import test from 'node:test';
import assert from 'node:assert/strict';
import {encodePartitions,decodePartitions} from '../candidates/permissions/partition-codec.mjs';
const state=()=>({schema:1,revision:1000,directory:{companies:[{id:'jie'}],accounts:Array.from({length:500},(_,i)=>({id:i,name:'測'.repeat(100)})),roster:[],memberships:[]},audit:Array.from({length:1000},(_,i)=>({revision:i+1,note:'測'.repeat(100)}))});
test('大量資料分區往返且每區及索引符合上限',()=>{const s=state(),b=encodePartitions(s);assert.ok(JSON.stringify(s).length>40000);assert.ok(b.parts.length>2);assert.ok([b.manifest,...b.parts].every(x=>x.length<=40000));assert.deepEqual(decodePartitions(b),s);});
test('缺區、重排、內容改動及索引不符均拒絕',()=>{const b=encodePartitions(state());for(const change of [x=>x.parts.pop(),x=>x.parts.reverse(),x=>x.parts[0]+=' ',x=>x.manifest=x.manifest.replace('1000','999')]){const copy=structuredClone(b);change(copy);assert.throws(()=>decodePartitions(copy));}});
test('單筆過大及索引過大拒絕，空區可往返',()=>{const s=state();s.directory.accounts=[{name:'測'.repeat(40000)}];assert.throws(()=>encodePartitions(s),/partition-capacity/);const empty={schema:1,revision:0,directory:{companies:[],accounts:[],roster:[],memberships:[]},audit:[]};assert.deepEqual(decodePartitions(encodePartitions(empty)),empty);assert.throws(()=>encodePartitions(empty,256),/partition-capacity/);});
