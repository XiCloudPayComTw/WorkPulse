// Real-clock local page readiness benchmark, separate from virtual-time smoke.
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep,extname} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const routes=['overview','attendance','entry','history','insights','settings'];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'};
// This probe uses a fixed 1366px local iframe. The legacy overview hash must
// resolve to the new report, not the removed desktop overview component.
export function desktopTimingReady(doc,route){
 const page=doc.querySelector('#page-content');
 if(!page||!doc.querySelector('[data-react-mounted=true]')||!doc.querySelector('.nav-list[data-react-navigation=true]')||!doc.querySelector('.mobile-nav[data-react-navigation=true]')||page.getAttribute('aria-busy')==='true')return false;
 if(route==='overview'||route==='insights')return !!page.querySelector('[data-react-report=true]')&&!!page.querySelector('[data-react-report-filters=true]')&&!page.querySelector('[data-react-overview=true],[data-wp-workspace-tabs]')&&doc.querySelector('.nav-list [aria-current=page]')?.dataset.view==='insights';
 const markers={attendance:'[data-react-attendance=true] .att-editor-fields',entry:'[data-react-journal=true] .task-card',history:'[data-react-history=true]',settings:'[data-react-settings=true]'};
 return !!markers[route]&&!!page.querySelector(markers[route]);
}
export async function browserPageTiming(browser,root,applicationCode){
 const profile=await mkdtemp(join(tmpdir(),'wp-page-timing-'));
 const samples=[];let child,timer,finish;
 const outcome=new Promise((ok,bad)=>{finish={ok,bad};});
 const probe='<script>const desktopTimingReady='+desktopTimingReady.toString()+';window.addEventListener("load",()=>{const route=location.hash.slice(2);const ready=()=>{if(!desktopTimingReady(document,route))return requestAnimationFrame(ready);requestAnimationFrame(()=>requestAnimationFrame(()=>{const n=performance.getEntriesByType("navigation")[0],sample={kind:"wp-timing",route,readyMs:Math.round(performance.now()),domContentMs:Math.round(n?.domContentLoadedEventEnd||0)};if(route!=="overview"){parent.postMessage(sample,location.origin);return;}const shell=document.querySelector("[data-wp-shell=react]"),nav=document.querySelector(".nav-list"),start=performance.now();nav?.querySelector("[data-view=attendance]")?.click();requestAnimationFrame(()=>{document.querySelector(".wp-daily-section-head [data-view=history]")?.click();requestAnimationFrame(()=>requestAnimationFrame(()=>{sample.navigationMs=Math.round(performance.now()-start);sample.shellRetained=!!shell&&shell===document.querySelector("[data-wp-shell=react]")&&nav===document.querySelector(".nav-list")&&!!document.querySelector("[data-react-history=true]");parent.postMessage(sample,location.origin)}))})}));};ready();},{once:true});</script>';
 const driver='<!doctype html><html><body><iframe id="page" style="width:1366px;height:900px;border:0"></iframe><script>const routes='+JSON.stringify(routes)+';let index=0;const frame=document.querySelector("#page");const next=()=>{frame.src="/index.html?case="+index+"#/"+routes[index]};window.addEventListener("message",async e=>{if(e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.kind!=="wp-timing"||e.data.route!==routes[index])return;const result=await fetch("/timing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(e.data)});if(!result.ok)return;if(++index<routes.length)next();});next();</script></body></html>';
 const server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://localhost');
   if(u.pathname==='/timing'&&req.method==='POST'){
    let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)throw Error('timing payload too large');}
    const v=JSON.parse(body);
    if(v.route!==routes[samples.length]||!Number.isFinite(v.readyMs)||v.readyMs<=0||!Number.isFinite(v.domContentMs)||v.domContentMs<0)throw Error('invalid timing sample');
    if(v.route==='overview'&&(!Number.isFinite(v.navigationMs)||v.navigationMs<=0||v.shellRetained!==true))throw Error('invalid retained shell navigation sample');
    samples.push({route:v.route,readyMs:v.readyMs,domContentMs:v.domContentMs,...(v.route==='overview'?{navigationMs:v.navigationMs,shellRetained:v.shellRetained}:{})});res.writeHead(204);res.end();
    if(samples.length===routes.length)finish.ok();return;
   }
   if(req.method!=='GET'){res.writeHead(405);res.end();return;}
   if(u.pathname==='/'){res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'no-store'});res.end(driver);return;}
   const pathname=decodeURIComponent(u.pathname),path=resolve(root,'.'+pathname);
   if(!path.startsWith(resolve(root)+sep)||!types[extname(path)]||!(pathname==='/index.html'||pathname==='/favicon.svg'||pathname.startsWith('/src/')||pathname.startsWith('/styles/'))){res.writeHead(404);res.end();return;}
   const data=pathname==='/src/workpulse-app.js'?Buffer.from(applicationCode,'utf8'):await readFile(path);
   res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-store'});
   res.end(pathname==='/index.html'?data.toString('utf8').replace('<script type="module" src="./src/app.js"></script>','<script defer src="/src/workpulse-app.js"></script>').replace('</body>',probe+'</body>'):data);
  }catch(error){res.writeHead(400);res.end();finish.bad(error);}
 });
 try{
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-extensions','--disable-background-timer-throttling','--disable-renderer-backgrounding','--window-size=1450,1000','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/'],{cwd:root,stdio:'ignore'});
  child.once('error',finish.bad);child.once('exit',(code,signal)=>finish.bad(Error('timing Chrome exited '+(code??signal))));
  timer=setTimeout(()=>finish.bad(Error('real-clock page readiness probe timed out: '+samples.length+'/'+routes.length+'; pending route: '+(routes[samples.length]||'none'))),45000);
  await outcome;
  // Broad regression ceiling, not a production SLA. Log exact values for comparison every batch.
  for(const sample of samples){console.log('PERF real-clock local readiness '+JSON.stringify(sample));if(sample.navigationMs!==undefined){console.log('PERF local legacy-overview (statistics)-to-history navigation '+sample.navigationMs+' ms; retained shell: '+sample.shellRetained);if(sample.navigationMs>1000)throw Error('local route switch exceeded 1000ms');}if(sample.readyMs>5000)throw Error('local page readiness exceeded 5000ms: '+sample.route);}
 }finally{
  clearTimeout(timer);
  if(child&&child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await Promise.race([new Promise(ok=>child.once('exit',ok)),delay(2000)]);if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await Promise.race([new Promise(ok=>child.once('exit',ok)),delay(1000)]);}}
  server.closeAllConnections();await new Promise(ok=>server.close(()=>ok()));
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
 }
}
