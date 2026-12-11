// 純數值趨勢診斷，區分持續上升訊號與已證實的洩漏。
const median=values=>{const sorted=values.slice().sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;};
export function latencySummary(values){
 if(!values.length||values.some(v=>!Number.isFinite(v)||v<0))throw Error('無效延遲樣本');
 const sorted=values.slice().sort((a,b)=>a-b);
 return {count:sorted.length,median:median(sorted),p95:sorted[Math.ceil(sorted.length*.95)-1],max:sorted.at(-1)};
}
export function heapTrend(samples){
 if(samples.length<5||samples.some(s=>!Number.isFinite(s.heapAfterBytes)||s.heapAfterBytes<0||!Number.isFinite(s.transitions))||samples.some((s,i)=>i>0&&s.transitions<=samples[i-1].transitions))throw Error('無效或不足 heap 樣本');
 const values=samples.map(s=>s.heapAfterBytes),base=values[0],window=Math.min(3,Math.floor(values.length/2));
 const first=median(values.slice(0,window)),last=median(values.slice(-window));
 const tail=values.slice(-window),tailRise=tail.at(-1)-tail[0];
 // 128 KiB 是診斷噪聲界線而非已校準的發布門檻；持續上升只標記複查。
 const noise=131072,delta=last-first,tailNondecreasing=tail.every((v,i)=>i===0||v>=tail[i-1]);
 return {count:values.length,baselineBytes:base,finalBytes:values.at(-1),peakBytes:Math.max(...values),deltaBytes:values.at(-1)-base,earlyMedianBytes:first,lateMedianBytes:last,medianDeltaBytes:delta,tailRiseBytes:tailRise,noiseBytes:noise,review:delta>noise&&tailRise>noise/2&&tailNondecreasing?'sustained-rise':delta>noise?'elevated-or-plateau':'within-diagnostic-band'};
}
