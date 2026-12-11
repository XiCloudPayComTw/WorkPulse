import test from 'node:test';
import assert from 'node:assert/strict';
import {heapTrend,latencySummary} from '../scripts/performance/artwork-lifecycle-metrics.mjs';
const samples=values=>values.map((heapAfterBytes,i)=>({heapAfterBytes,transitions:i*60}));
test('heap 診斷區別小波動、階梯後持平及持續上升',()=>{
 assert.equal(heapTrend(samples([1000000,1050000,1005000,1070000,1020000,1050000])).review,'within-diagnostic-band');
 assert.equal(heapTrend(samples([1000000,1001000,1002000,1250000,1250000,1250000])).review,'elevated-or-plateau');
 const trend=heapTrend(samples([1000000,1100000,1200000,1300000,1400000,1500000]));
 assert.equal(trend.review,'sustained-rise');assert.equal(trend.deltaBytes,500000);assert.equal(trend.peakBytes,1500000);
});
test('heap 拒絕不足、非數字及亂序樣本',()=>{
 assert.throws(()=>heapTrend(samples([1,2,3])),/無效/);
 assert.throws(()=>heapTrend(samples([1,2,3,4,NaN])),/無效/);
 const s=samples([1,2,3,4,5]);s[4].transitions=0;assert.throws(()=>heapTrend(s),/無效/);
});
test('延遲分布不修改來源並拒絕無效樣本',()=>{
 const input=[40,10,30,20];assert.deepEqual(latencySummary(input),{count:4,median:25,p95:40,max:40});assert.deepEqual(input,[40,10,30,20]);
 assert.throws(()=>latencySummary([]),/無效/);assert.throws(()=>latencySummary([-1]),/無效/);
});
