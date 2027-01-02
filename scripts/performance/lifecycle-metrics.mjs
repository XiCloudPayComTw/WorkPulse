// Broad first-run guardrails, not a proof of leak absence or a production SLA.
const MiB=1024*1024;
// 共用巡檢路線與預期殼層寫入數，新增導覽時不讓驗證器保留舊路線長度。
const viewport=(name,width,height,routes,actionWritesPerCycle)=>Object.freeze({name,width,height,routes:Object.freeze(routes),actionWritesPerCycle});
export const LIFECYCLE_VIEWPORTS=Object.freeze([
 viewport('desktop',1366,900,['insights','attendance','history','settings','insights','attendance','history'],4),
 viewport('mobile',390,844,['insights','attendance','history','settings','attendance','history'],4)
]);
// Fixed profiles keep CI reproducible and manual tests bounded.
const profile=(cycles,step,idleMs)=>Object.freeze({cycles,step,idleMs:Object.freeze(idleMs)});
export const LIFECYCLE_PROFILES=Object.freeze({standard:profile(30,10,[6500]),soak:profile(300,30,[300000,300000,300000])});
export function lifecycleProfile(name='standard'){
 if(!Object.hasOwn(LIFECYCLE_PROFILES,name))throw Error('Unknown lifecycle profile: '+name);
 return LIFECYCLE_PROFILES[name];
}
export function lifecycleCheckpoints(name='standard'){
 const p=lifecycleProfile(name);
 return [...Array.from({length:p.cycles/p.step+1},(_,i)=>i*p.step),...p.idleMs.map((_,i)=>p.cycles+i+1)];
}
export function lifecycleArtifactName(name='standard'){
 lifecycleProfile(name);
 return name==='standard'?'lifecycle-stress.json':'lifecycle-soak.json';
}
export function evaluateLifecycleSamples(samples,{mobile,navigationMs,profile='standard'}){
 const p=lifecycleProfile(profile),checkpoints=lifecycleCheckpoints(profile),viewport=LIFECYCLE_VIEWPORTS[mobile?1:0];
 if(samples.length!==checkpoints.length||samples.some((s,i)=>s.cycle!==checkpoints[i]))throw Error('Missing lifecycle checkpoints');
 const fields=['heapBeforeBytes','heapAfterBytes','heapTotalBytes','documents','nodes','listeners','timers','intervals','frames','observers','errors'];
 for(const s of samples)for(const key of fields)if(!Number.isFinite(s[key])||s[key]<0)throw Error('Invalid lifecycle metric '+key);
 if(navigationMs.length!==p.cycles*viewport.routes.length||navigationMs.some(x=>!Number.isFinite(x)||x<0))throw Error('Invalid navigation timings');
 const base=samples[0],last=samples.at(-1),violations=[];
 const shellWrites={};for(const key of ['actions','support','waiting','recovery']){
  if(samples.some(s=>!Number.isSafeInteger(s.shellWrites?.[key])||s.shellWrites[key]<0))throw Error('Invalid shell write metric '+key);
  shellWrites[key]=last.shellWrites[key]-base.shellWrites[key];
  if(samples.some((s,i)=>i>0&&s.shellWrites[key]<samples[i-1].shellWrites[key]))throw Error('Nonmonotonic shell write metric '+key);
  const expected=key==='actions'?p.cycles*viewport.actionWritesPerCycle:0;
  if(shellWrites[key]!==expected)violations.push('shell '+key+' writes '+shellWrites[key]+' expected '+expected);
  for(const s of samples){
   const expectedAt=key==='actions'?Math.min(s.cycle,p.cycles)*viewport.actionWritesPerCycle:0;
   if(s.shellWrites[key]-base.shellWrites[key]!==expectedAt)violations.push('shell '+key+' checkpoint '+s.cycle+' differs from expected '+expectedAt);
  }
 }
 const limits={heapAfterBytes:Math.max(4*MiB,base.heapAfterBytes*.35),nodes:Math.max(1000,base.nodes*.25),listeners:Math.max(500,base.listeners*.30),documents:1};
 const deltas={};for(const key of Object.keys(limits)){
  deltas[key]=last[key]-base[key];
  const peak=Math.max(...samples.slice(1).map(x=>x[key]-base[key]));
  if(peak>limits[key])violations.push(key+' post-GC peak growth '+peak+' > '+limits[key]);
 }
 for(const s of samples){
  if(s.regions?.join(',')!=='desktop,header,history,mobile')violations.push('unexpected regions at '+s.cycle);
  if(s.observers!==(mobile?1:0)||s.errors!==0)violations.push('observer/error count at '+s.cycle);
  if(s.intervals>base.intervals||s.timers>base.timers+2||s.frames>base.frames+2)violations.push('pending timers/frames at '+s.cycle);
 }
 const sorted=[...navigationMs].sort((a,b)=>a-b),p95=sorted[Math.ceil(sorted.length*.95)-1];
 if(p95>1000)violations.push('navigation p95 exceeded 1000 ms');
 // Report late slope and idle growth as observations, not a leak verdict.
 const active=samples.filter(s=>s.cycle<=p.cycles),middle=active[Math.floor(active.length/2)],end=active.at(-1);
 const heapTrend={peakGrowthBytes:Math.max(...samples.map(s=>s.heapAfterBytes-base.heapAfterBytes)),firstHalfGrowthBytes:middle.heapAfterBytes-base.heapAfterBytes,lateGrowthBytes:end.heapAfterBytes-middle.heapAfterBytes,lateBytesPer100Switches:Math.round((end.heapAfterBytes-middle.heapAfterBytes)*100/((end.cycle-middle.cycle)*viewport.routes.length)),idleGrowthBytes:last.heapAfterBytes-end.heapAfterBytes,idleSamples:samples.filter(s=>s.cycle>p.cycles).map(s=>({checkpoint:s.cycle,heapAfterBytes:s.heapAfterBytes,deltaBytes:s.heapAfterBytes-end.heapAfterBytes}))};
 return {deltas,limits,shellWrites,heapTrend,baseline:{heap:base.heapAfterBytes,nodes:base.nodes,listeners:base.listeners,documents:base.documents},final:{heap:last.heapAfterBytes,nodes:last.nodes,listeners:last.listeners,documents:last.documents},navigation:{samples:sorted.length,medianMs:sorted[Math.floor(sorted.length/2)],p95Ms:p95,maxMs:sorted.at(-1)},violations};
}
