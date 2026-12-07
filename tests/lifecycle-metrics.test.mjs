import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLifecycleSamples} from '../scripts/performance/lifecycle-metrics.mjs';
const sample=(cycle,extra={})=>({cycle,heapBeforeBytes:9000000,heapAfterBytes:8000000,heapTotalBytes:16000000,documents:1,nodes:1000,listeners:200,timers:0,intervals:0,frames:0,observers:1,errors:0,shellWrites:{actions:Math.min(cycle,30)*2,support:0,waiting:0,recovery:0},regions:['desktop','header','history','mobile'],...extra});
const options={mobile:true,navigationMs:Array.from({length:120},(_,i)=>10+i%3*10)};
test('post-GC lifecycle metrics tolerate normal pre-GC fluctuation',()=>{
 const samples=[0,10,20,30,31].map(c=>sample(c,{heapBeforeBytes:9000000+c*100000}));
 assert.deepEqual(evaluateLifecycleSamples(samples,options).violations,[]);
});
test('lifecycle guard catches growth even if final sample recovers, and pending resource leaks',()=>{
 const samples=[sample(0),sample(10,{heapAfterBytes:18000000,nodes:3500,listeners:900,documents:4}),sample(20,{timers:4,intervals:1,observers:2}),sample(30),sample(31)];
 const v=evaluateLifecycleSamples(samples,options).violations.join(' ');
 for(const field of ['heapAfterBytes','nodes','listeners','documents','pending timers','observer'])assert.ok(v.includes(field),v);
});
test('incomplete, invalid, or unexpected root counts cannot silently pass',()=>{
 assert.throws(()=>evaluateLifecycleSamples([sample(0)],options),/checkpoints/);
 const samples=[0,10,20,30,31].map(c=>sample(c));
 samples[1].regions=['header'];assert.ok(evaluateLifecycleSamples(samples,options).violations.some(x=>x.includes('regions')));
 samples[2].nodes=NaN;assert.throws(()=>evaluateLifecycleSamples(samples,options),/Invalid/);
});

test('unchanged shell slots must not be rewritten during local route stress',()=>{
 const samples=[0,10,20,30,31].map(c=>sample(c));
 samples[4].shellWrites.support=1;
 assert.ok(evaluateLifecycleSamples(samples,options).violations.some(x=>x.includes('shell support writes')));
 samples[4].shellWrites.support=0;samples[4].shellWrites.actions=61;
 assert.ok(evaluateLifecycleSamples(samples,options).violations.some(x=>x.includes('shell actions writes')));
});
