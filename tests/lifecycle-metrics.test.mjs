import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateLifecycleSamples,lifecycleProfile,lifecycleCheckpoints,lifecycleArtifactName,LIFECYCLE_VIEWPORTS} from '../scripts/performance/lifecycle-metrics.mjs';
const sample=(cycle,extra={})=>({cycle,heapBeforeBytes:9000000,heapAfterBytes:8000000,heapTotalBytes:16000000,documents:1,nodes:1000,listeners:200,timers:0,intervals:0,frames:0,observers:1,errors:0,shellWrites:{actions:Math.min(cycle,30)*4,support:0,waiting:0,recovery:0},regions:['desktop','header','history','mobile'],...extra});
const options={mobile:true,navigationMs:Array.from({length:180},(_,i)=>10+i%3*10)};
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
 samples[4].shellWrites.support=0;samples[4].shellWrites.actions=121;
 assert.ok(evaluateLifecycleSamples(samples,options).violations.some(x=>x.includes('shell actions writes')));
});

test('standard profile is unchanged and extended soak uses bounded measurements',()=>{
 assert.deepEqual(lifecycleCheckpoints(),[0,10,20,30,31]);
 assert.deepEqual(lifecycleProfile('standard').idleMs,[6500]);
 assert.deepEqual(lifecycleCheckpoints('soak'),[0,30,60,90,120,150,180,210,240,270,300,301,302,303]);
 assert.deepEqual(lifecycleProfile('soak').idleMs,[300000,300000,300000]);
 assert.equal(lifecycleArtifactName(),'lifecycle-stress.json');
 assert.equal(lifecycleArtifactName('soak'),'lifecycle-soak.json');
 assert.throws(()=>lifecycleProfile('constructor'),/Unknown/);
 assert.throws(()=>lifecycleProfile('invalid'),/Unknown/);
});
test('extended soak keeps the original guards and reports late and idle growth',()=>{
 for(const mobile of [true,false]){
  const checkpoints=lifecycleCheckpoints('soak'),nav=Array.from({length:mobile?1800:2100},()=>33);
  const samples=checkpoints.map(c=>sample(c,{heapAfterBytes:8000000+Math.min(c,300)*1000+(c>300?(c-300)*100:0),observers:mobile?1:0,shellWrites:{actions:Math.min(c,300)*4,support:0,waiting:0,recovery:0}}));
  const result=evaluateLifecycleSamples(samples,{mobile,navigationMs:nav,profile:'soak'});
  assert.deepEqual(result.violations,[]);
  assert.equal(result.heapTrend.lateGrowthBytes,150000);
  assert.equal(result.heapTrend.idleGrowthBytes,300);
  assert.equal(result.heapTrend.peakGrowthBytes,300300);
  assert.equal(result.heapTrend.idleSamples.length,3);
  assert.equal(result.heapTrend.lateBytesPer100Switches,mobile?16667:14286);
  assert.throws(()=>evaluateLifecycleSamples(samples.slice(0,-1),{mobile,navigationMs:nav,profile:'soak'}),/checkpoints/);
  assert.throws(()=>evaluateLifecycleSamples(samples,{mobile,navigationMs:nav.slice(1),profile:'soak'}),/timings/);
  samples[2].shellWrites.actions++;
  assert.ok(evaluateLifecycleSamples(samples,{mobile,navigationMs:nav,profile:'soak'}).violations.some(x=>x.includes('checkpoint')));
  samples[2].shellWrites.actions--;
  samples[12].heapAfterBytes=20000000;
  assert.ok(evaluateLifecycleSamples(samples,{mobile,navigationMs:nav,profile:'soak'}).violations.some(x=>x.includes('heapAfterBytes')));
 }
});

test('mobile includes authorized statistics and settings; old timing counts cannot pass',()=>{
 assert.deepEqual(LIFECYCLE_VIEWPORTS[1].routes,['insights','attendance','history','settings','attendance','history']);
 const samples=lifecycleCheckpoints().map(c=>sample(c));
 assert.throws(()=>evaluateLifecycleSamples(samples,{mobile:true,navigationMs:Array(120).fill(10)}),/timings/);
 assert.equal(evaluateLifecycleSamples(samples,options).navigation.samples,180);
});
