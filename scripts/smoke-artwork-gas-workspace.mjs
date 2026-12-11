// 隔離六頁真實 Chromium 測試：本機 HTTP + GAS RPC 替身 + 真正 Web Locks/localStorage。
// 不呼叫 Google、無正式工作簿，測試資料只保留於本程序。
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {createArtworkService} from '../src/features/artwork/service.js';
const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync('which',[x]).status===0);
if(!browser)throw Error('Chromium missing');
const out=resolve('artifacts/artwork-gas-lab'),html=await readFile(join(out,'Index.html'),'utf8');
// 僅測試伺服器注入 RPC 替身；發布的 Index.html 不含此程式。
const bridge=`<script>
window.google={script:{run:{withSuccessHandler(ok){return {withFailureHandler(fail){
 const call=(name,args)=>fetch('/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,args})}).then(async r=>{if(!r.ok)throw Error('mock failure');return r.json();}).then(ok,fail);
 return {wpArtworkLabStatus:(...a)=>call('status',a),wpArtworkLabRead:(...a)=>call('read',a),wpArtworkLabExecute:(...a)=>call('execute',a)};
}};}}}};
</script>`;
const driver=(width)=>`<!doctype html><html><body style="margin:0"><iframe id="frame" style="width:${width}px;height:900px;border:0"></iframe><script>
(async()=>{
 const frame=document.getElementById('frame'),check=(v,m)=>{if(!v)throw Error(m);};
 const wait=async(fn,label)=>{const start=performance.now();while(!fn()){if(performance.now()-start>8000)throw Error('timeout '+label);await new Promise(r=>setTimeout(r,20));}};
 const open=async()=>{const loaded=new Promise(r=>frame.addEventListener('load',r,{once:true}));frame.src='/lab?reload='+Math.random();await loaded;};
 const d=()=>frame.contentDocument,$=id=>d().getElementById(id),body=()=>d().body.dataset;
 const rpc=async()=>await (await fetch('/state')).json();
 const go=tab=>d().querySelector('[data-tab='+tab+']').click();
 const ready=()=>body().syncStatus==='ready'&&!$('sync-refresh').disabled;
 const form=async(kind,values,revision,index=0)=>{
  const f=d().querySelectorAll('[data-form='+kind+']')[index];
  check(!!f,'missing form '+kind);f.closest('details')?.setAttribute('open','');
  for(const [k,v] of Object.entries(values))f.elements[k].value=v;
  check(f.checkValidity(),'invalid form '+kind);check(!f.querySelector('button[type=submit]').disabled,'blocked form '+kind);
  f.requestSubmit();await wait(()=>ready()&&Number(body().syncRevision)===revision,kind+' '+revision);
 };
 try{
  await open();check((await rpc()).calls===0,'no auto connect');check(body().stock==='0','no seed');
  check($('mode').hidden&&$('sync-other').hidden,'simulation controls hidden');
  $('connect').click();await wait(ready,'connect');check(body().syncRevision==='0','empty cloud');
  $('month').value='2026-12';$('month').dispatchEvent(new Event('change')); // 使用固定虛構月份，不依賴測試日期。
  go('projects');await form('case',{storeId:'__new',newStoreName:'測試店',title:'測試案件',date:'2026-12-10',dueDate:''},1);
  await form('custom',{title:'測試任務',category:'測試'},2);
  d().querySelector('[data-action=complete]').click();await wait(()=>ready()&&body().syncRevision==='3','task complete');
  go('templates');await form('template',{title:'圖貼',category:'機台'},4);
  const state=await rpc();const familyId=state.templates[0].id,storeId=state.stores[0].id;
  go('printing');await form('print-product',{familyId,sku:'LAB-1',name:'測試圖貼',specification:'A4',material:'貼紙',version:'1',unit:'張'},5);
  const productId=(await rpc()).products[0].id;
  await form('print-batch',{productId,date:'2026-12-10',planned:'10',printed:'10',vendor:'測試印刷'},6);
  const batchId=(await rpc()).batches[0].id;
  go('stock');await form('stock-movement',{batchId,date:'2026-12-10',quantity:'10'},7,0);check(body().stock==='10','receipt stock');
  await fetch('/lose',{method:'POST'});
  const issue=d().querySelectorAll('[data-form=stock-movement]')[1];issue.closest('details').open=true;
  for(const [k,v] of Object.entries({kind:'issue',productId,storeId,date:'2026-12-10',quantity:'2'}))issue.elements[k].value=v;
  issue.requestSubmit();await wait(()=>body().syncStatus==='uncertain'&&!$('sync-retry').disabled,'lost reply');
  const id=body().syncPending;check(id&&body().stock==='10','preserve confirmed stock');check((await rpc()).revision===8,'committed once');
  go('statistics');check(body().syncPending===id,'pending across page');
  await open();$('connect').click();await wait(()=>body().syncStatus==='uncertain'&&!$('sync-retry').disabled,'reload pending');
  check(body().syncPending===id&&$('sync-command').textContent.includes('stock.move'),'original request visible');
  check((await rpc()).revision===8,'no auto retry');$('sync-retry').click();await wait(ready,'retry');check(body().syncRevision==='8','deduplicated');
  $('month').value='2026-12';$('month').dispatchEvent(new Event('change'));check(body().stock==='8','confirmed stock after reload');
  go('statistics');check(!!d().querySelector('[data-demand-report=true]'),'statistics');
  check(d().documentElement.scrollWidth<=frame.contentWindow.innerWidth+2,'overflow');
  await fetch('/readonly',{method:'POST'});await open();$('connect').click();await wait(ready,'read only');go('projects');
  check(d().querySelector('[data-form=case] button').disabled,'read only forms');check((await rpc()).revision===8,'read only no write');
  await fetch('/result',{method:'POST',body:JSON.stringify({ok:true,width:${width},revision:8})});
 }catch(error){await fetch('/result',{method:'POST',body:JSON.stringify({ok:false,width:${width},message:error.message})});}
})();</script></body></html>`;
// 每種桌機尺寸使用獨立伺服器、來源及瀏覽器設定，避免測試日誌交叉污染。
async function run(width){
 const events=[],scope='a'.repeat(64);let calls=0,lose=false,writesEnabled=true,child,timer;
 const service=createArtworkService({authorize:()=> 'lab@example.test',withLock:fn=>fn(),readEvents:()=>events,appendEvent:e=>events.push(e),now:()=>new Date().toISOString()});
 let finish;const result=new Promise(r=>{finish=r;});
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   const send=(v,status=200)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v));};
   if(path==='/'||path==='/lab'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(path==='/'?driver(width):html.replace('</head>',bridge+'</head>'));return;}
   if(path==='/state'){send({...service.read({}).state,revision:events.length,calls});return;}
   if(path==='/lose'&&req.method==='POST'){lose=true;send({});return;}
   if(path==='/readonly'&&req.method==='POST'){writesEnabled=false;send({});return;}
   let raw='';for await(const c of req){raw+=c;if(raw.length>100000)throw Error('request too large');}
   if(path==='/result'&&req.method==='POST'){send({});finish(JSON.parse(raw));return;}
   if(path!=='/rpc'||req.method!=='POST'){send({},404);return;}
   calls++;const {name,args}=JSON.parse(raw);
   if(name==='status'){send({companyId:'jie',mode:'isolated-lab',scope,writesEnabled});return;}
   if(args[0]!==scope)throw Error('scope');
   if(name==='read'){send({scope,...service.read({})});return;}
   if(name==='execute'&&writesEnabled){const reply=service.execute({},args[1],{structured:true});if(lose){lose=false;send({},500);return;}send({kind:'committed',scope,...reply});return;}
   throw Error('rpc denied');
  }catch(error){res.writeHead(400);res.end();}
 });
 const profile=await mkdtemp(join(tmpdir(),'wp-artwork-gas-workspace-'));
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--user-data-dir='+profile,'--window-size='+width+',900','http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
  child.once('error',e=>finish({ok:false,message:e.message}));child.once('exit',code=>finish({ok:false,message:'Chrome exit '+code}));
  timer=setTimeout(()=>finish({ok:false,message:'browser timeout'}),45000);
  const r=await result;assert.equal(r.ok,true,JSON.stringify(r));return r;
 }finally{clearTimeout(timer);if(child&&child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{child.once('exit',r);setTimeout(r,1500).unref();});}server.closeAllConnections();await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
const results=[];for(const width of [1024,1366])results.push(await run(width));
await writeFile(join(out,'browser-lab-report.json'),JSON.stringify({syntheticRpc:true,realBrowserStorage:true,results},null,2));
console.log('美工六頁隔離 GAS 替身 Chromium：2/2 桌機尺寸通過');
