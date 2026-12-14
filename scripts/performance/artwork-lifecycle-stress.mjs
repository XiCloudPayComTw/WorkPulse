// 僅在隔離美工模擬包使用真實 Chromium CDP；不接觸 GAS 或正式資料。
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp} from 'node:fs/promises';
import {cleanupArtworkBrowser} from './artwork-browser-cleanup.mjs';
import {discoverArtworkTarget,retryArtworkStartup} from './artwork-browser-startup.mjs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {heapTrend,latencySummary,lateHeapTrend} from './artwork-lifecycle-metrics.mjs';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/artwork-preview'),html=await readFile(join(out,'artwork-preview.html'));
const soak=process.argv.includes('--soak'),groups=soak?50:5;
const report={synthetic:true,scope:'isolated local preview, real-clock CDP; not GAS or production',mode:soak?'soak':'standard',candidateSha:process.env.ARTWORK_CANDIDATE_SHA??null,checkoutSha:process.env.GITHUB_SHA??null,nodeVersion:process.version,groups,transitionsPerGroup:60,viewports:[]};
const server=createServer((req,res)=>{if(req.url!=='/'){res.writeHead(404);res.end();return;}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);});
await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
const url='http://127.0.0.1:'+server.address().port+'/';
// 探針只保存純數字與字串，不保存被替換的 DOM 或應用程式回呼。
function install(){
 let errors=0;
 addEventListener('error',()=>errors++);
 addEventListener('unhandledrejection',()=>errors++);
 window.__artworkStress={
  counts:()=>({errors,analysis:JSON.parse(document.body.dataset.analysisCounts),visibleNodes:document.querySelectorAll('*').length,view:document.body.dataset.view,status:document.body.dataset.syncStatus,stock:document.body.dataset.stock,printed:document.body.dataset.printed}),
  paint:()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))
 };
}
async function exercise(repeats){
 const p=window.__artworkStress,b=document.body,latencies=[],handlerMs=[];
 const initial=p.counts();
 for(let i=0;i<repeats;i++)for(const tab of ['projects','templates','printing','stock','statistics','overview']){
  const button=document.querySelector('[data-tab="'+tab+'"]');
  const start=performance.now();button.click();handlerMs.push(performance.now()-start);await p.paint();
  if(b.dataset.view!==tab||document.querySelector('[aria-current=page]')?.dataset.tab!==tab||b.dataset.syncStatus!=='ready')throw Error('切頁未就緒 '+tab);
  latencies.push(performance.now()-start);
 }
 const after=p.counts();
 if(JSON.stringify(initial.analysis)!==JSON.stringify(after.analysis)||initial.stock!==after.stock||initial.printed!==after.printed||after.errors)throw Error('固定篩選重算或資料異常 '+JSON.stringify(after));
 return {latencies,handlerMs};
}
// 刻意切換篩選及模擬工作區，驗證清理後可回到同一初始狀態。
async function resetCycle(){
 const p=window.__artworkStress,b=document.body,$=id=>document.getElementById(id),initial=p.counts();
 const wait=async()=>{for(let i=0;i<100;i++){if(b.dataset.syncStatus==='ready')return;await new Promise(ok=>setTimeout(ok,10));}throw Error('模擬重設未完成');};
 const go=async tab=>{document.querySelector('[data-tab="'+tab+'"]').click();await p.paint();};
 const unit=$('unit').value,month=$('month').value;
 const change=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('change',{bubbles:true}));};
 change('unit',unit==='張'?'卷':'張');change('month','2026-07');await go('stock');await go('statistics');
 change('unit',unit);change('month',month);await go('overview');
 $('mode').click();await wait();await p.paint();if(b.dataset.empty!=='true')throw Error('未進入空資料');
 $('mode').click();await wait();await p.paint();if(b.dataset.empty!=='false')throw Error('未還原展示資料');
 change('unit',unit);change('month',month);await go('stock');await go('statistics');await go('overview');
 const after=p.counts();
 if(after.stock!==initial.stock||after.printed!==initial.printed||after.errors||after.analysis.slots!==3)throw Error('重設後資料或快取不一致 '+JSON.stringify(after));
}
async function connect(profile,child){
 const ws=await discoverArtworkTarget({profile,child});
 const socket=new WebSocket(ws),pending=new Map();let seq=0;
 try{await new Promise((ok,bad)=>{const t=setTimeout(()=>bad(Error('CDP open timeout')),10000);socket.addEventListener('open',()=>{clearTimeout(t);ok();},{once:true});socket.addEventListener('error',()=>{clearTimeout(t);bad(Error('CDP open error'));},{once:true});socket.addEventListener('close',()=>{clearTimeout(t);bad(Error('CDP closed before handshake'));},{once:true});});}catch(e){socket.close();throw e;}
 socket.addEventListener('message',e=>{const v=JSON.parse(e.data),p=pending.get(v.id);if(!p)return;pending.delete(v.id);clearTimeout(p.timer);v.error?p.bad(Error(v.error.message)):p.ok(v.result);});
 socket.addEventListener('close',()=>{for(const p of pending.values()){clearTimeout(p.timer);p.bad(Error('CDP closed'));}pending.clear();});
 return {close:()=>socket.close(),call:(method,params={},timeout=30000)=>new Promise((ok,bad)=>{
  const id=++seq,timer=setTimeout(()=>{pending.delete(id);bad(Error('CDP timeout '+method));},timeout);pending.set(id,{ok,bad,timer});
  try{socket.send(JSON.stringify({id,method,params}));}catch(e){clearTimeout(timer);pending.delete(id);bad(e);}
 })};
}
async function evaluate(cdp,expression){
 const v=await cdp.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);
 return v.result.value;
}
async function sample(cdp,transitions){
 await delay(300);
 const before=await cdp.call('Runtime.getHeapUsage');
 await cdp.call('HeapProfiler.collectGarbage');await cdp.call('HeapProfiler.collectGarbage');
 const heap=await cdp.call('Runtime.getHeapUsage'),dom=await cdp.call('Memory.getDOMCounters'),counts=await evaluate(cdp,'window.__artworkStress.counts()');
 return {transitions,heapBeforeBytes:before.usedSize,heapAfterBytes:heap.usedSize,heapTotalBytes:heap.totalSize,documents:dom.documents,nodes:dom.nodes,listeners:dom.jsEventListeners,...counts};
}
const save=()=>writeFile(join(out,soak?'artwork-lifecycle-soak.json':'artwork-lifecycle-stress.json'),JSON.stringify(report,null,2)+'\n');
try{
 for(const width of [1024,1366]){
  const row={width,height:900,samples:[],steadySamples:[],latencyMs:[],handlerMs:[]};report.viewports.push(row);
  let resource,cdp,primaryError;row.startupAttempts=[];
  try{
   resource=await retryArtworkStartup({
    open:async()=>{
     const profile=await mkdtemp(join(tmpdir(),'artwork-cdp-'));
     const child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
     let stderr='';child.stderr?.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-8192);});
     child.on('error',e=>{child.artworkSpawnError=String(e);});
     const r={profile,child,stderr:()=>stderr,handshake:async()=>{r.cdp=await connect(profile,child);await r.cdp.call('Browser.getVersion',{},5000);}};
     return r;
    },
    closeFailed:async r=>{try{row.startupAttempts.at(-1).cleanup=await cleanupArtworkBrowser(r);}catch(e){row.startupAttempts.at(-1).cleanup={status:'failed',error:String(e)};throw e;}finally{await save();}},
    record:async entry=>{row.startupAttempts.push(entry);console.log('ARTWORK STARTUP '+JSON.stringify({width,...entry}));await save();}
   });
   cdp=resource.cdp;await cdp.call('Page.enable');await cdp.call('Runtime.enable');await cdp.call('HeapProfiler.enable');
   row.browser=(await cdp.call('Browser.getVersion')).product;
   await cdp.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
   await cdp.call('Page.addScriptToEvaluateOnNewDocument',{source:'('+install.toString()+')();window.__artworkStress.exercise=('+exercise.toString()+');window.__artworkStress.resetCycle=('+resetCycle.toString()+');'});
   await cdp.call('Page.navigate',{url});
   let ready=false;for(let i=0;i<100;i++){try{ready=await evaluate(cdp,'document.body?.dataset.syncStatus==="ready"&&document.body?.dataset.view==="overview"');}catch(e){if(!/context|navigat/i.test(String(e)))throw e;}if(ready)break;await delay(100);}
   assert.ok(ready,'美工工作區未就緒');
   // 先暖機兩輪並執行一次重設，避免把首次配置當作洩漏。
   await evaluate(cdp,'window.__artworkStress.resetCycle()');
   await evaluate(cdp,'window.__artworkStress.exercise(2)');
   const base=await sample(cdp,0);row.samples.push(base);row.steadySamples.push(base);await save();
   for(let i=1;i<=groups;i++){
    const measured=await evaluate(cdp,'window.__artworkStress.exercise(10)');
    row.latencyMs.push(...measured.latencies);row.handlerMs.push(...measured.handlerMs);
    // 固定頁籤切換與重設分開採樣，失敗前先保留兩類已取得的數據。
    const steady=await sample(cdp,i*60);row.steadySamples.push(steady);await save();
    await evaluate(cdp,'window.__artworkStress.resetCycle()');
    const s=await sample(cdp,i*60);row.samples.push(s);await save();
    for(const [phase,v] of [['steady',steady],['reset',s]]){
     assert.equal(v.view,'overview');assert.equal(v.status,'ready');assert.equal(v.errors,0);assert.equal(v.analysis.slots,3);
     assert.equal(v.visibleNodes,base.visibleNodes,phase+' 畫面節點累積');assert.equal(v.documents,base.documents,phase+' 文件累積');
     assert.ok(v.nodes<=base.nodes+30,phase+' 原生 DOM 節點成長 '+JSON.stringify(v));
     assert.ok(v.listeners<=base.listeners+4,phase+' 事件監聽器成長 '+JSON.stringify(v));
     assert.ok(v.heapAfterBytes<=base.heapAfterBytes+Math.max(1500000,base.heapAfterBytes*.30),phase+' GC 後 heap 成長 '+JSON.stringify(v));
    }
   }
   assert.equal(row.latencyMs.length,groups*60);assert.equal(row.handlerMs.length,groups*60);
   assert.equal(row.samples.length,groups+1);assert.equal(row.steadySamples.length,groups+1);
   assert.deepEqual(row.samples.map(s=>s.transitions),Array.from({length:groups+1},(_,i)=>i*60));
   assert.deepEqual(row.steadySamples.map(s=>s.transitions),row.samples.map(s=>s.transitions));
   row.latency=latencySummary(row.latencyMs);row.handlerLatency=latencySummary(row.handlerMs);
   row.trends={steady:heapTrend(row.steadySamples),reset:heapTrend(row.samples)};
   row.resetHeapDeltas=row.samples.slice(1).map((s,i)=>({transitions:s.transitions,deltaBytes:s.heapAfterBytes-row.steadySamples[i+1].heapAfterBytes}));
   if(soak){
    row.lateTrends={steady:lateHeapTrend(row.steadySamples),reset:lateHeapTrend(row.samples)};
    // 診斷訊號獨立於硬性資源門檻，不能把綠燈當作已確認沒有洩漏。
    row.reviewRequired=Object.values(row.lateTrends).some(t=>t.review==='late-rise');
   }
   row.passed=true;await save();
   console.log('ARTWORK VIEWPORT MEASURED '+JSON.stringify({width,transitions:row.latency.count,baseline:row.samples[0],final:row.samples.at(-1),lateTrends:row.lateTrends,reviewRequired:row.reviewRequired}));
  }catch(e){primaryError=e;row.error=String(e);await save();throw e;}
  finally{
   try{if(resource)row.cleanup=await cleanupArtworkBrowser(resource);}
   catch(e){row.cleanup={status:'failed',error:String(e)};console.error('ARTWORK CLEANUP FAILED '+String(e));if(!primaryError){await save();throw e;}}
   await save();
  }
 }
 if(soak){report.reviewRequired=report.viewports.some(v=>v.reviewRequired);await save();console.log('ARTWORK SOAK REVIEW '+JSON.stringify({reviewRequired:report.reviewRequired,viewports:report.viewports.map(v=>({width:v.width,browser:v.browser,lateTrends:v.lateTrends,latency:v.latency,handlerLatency:v.handlerLatency,baseline:v.samples[0],final:v.samples.at(-1)}))}));}
 console.log('ARTWORK LIFECYCLE STRESS '+JSON.stringify(report.viewports.map(({width,latency,handlerLatency,samples,steadySamples,trends,resetHeapDeltas})=>({width,latency,handlerLatency,baseline:samples[0],final:samples.at(-1),trends,resetHeapDeltas,steadyHeap:steadySamples.map(s=>s.heapAfterBytes),resetHeap:samples.map(s=>s.heapAfterBytes)}))));
}finally{await new Promise(ok=>server.close(ok));}
