// Real-clock CDP measurements; no production dependency, no external network or real data.
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {readFile,mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {buildApplicationBundle,injectApplicationBundle} from '../frontend/react-bundle.mjs';
import {evaluateLifecycleSamples,lifecycleProfile,lifecycleCheckpoints,lifecycleArtifactName,LIFECYCLE_VIEWPORTS} from './lifecycle-metrics.mjs';

const viewports=LIFECYCLE_VIEWPORTS;
const WARMUP=5;
// Instrument only numeric IDs/counts: never keep an old DOM node, callback or observer alive in the probe.
function installProbe(){
 const now=new Date(),month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
 const employees=[{id:'me',name:'測試員工'}, {id:'other',name:'測試同仁'}];
 const journals=employees.flatMap(e=>Array.from({length:10},(_,i)=>({id:e.id+'-'+i,date:month+'-'+String(i+1).padStart(2,'0'),employeeId:e.id,tasks:Array.from({length:10},(_,k)=>({id:e.id+'-'+i+'-'+k,category:'其他',title:'測試工作',description:'固定測試文字 '+k,status:k%2?'done':'doing',hours:1}))})));
 localStorage.setItem('workpulse:v1',JSON.stringify({version:1,mode:'local',employees,projects:[],categories:['其他'],journals}));
 localStorage.setItem('workpulse:selected-person:v1','me');
 const native={timeout:window.setTimeout.bind(window),interval:window.setInterval.bind(window),clearTimeout:window.clearTimeout.bind(window),clearInterval:window.clearInterval.bind(window),raf:window.requestAnimationFrame.bind(window),caf:window.cancelAnimationFrame.bind(window)};
 const timers=new Map(),frames=new Set();let observers=0,errors=0;
 const shellWrites={actions:0,support:0,waiting:0,recovery:0};
 const html=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');
 Object.defineProperty(Element.prototype,'innerHTML',{...html,set(value){
  const slot=this.matches('.top-actions')?'actions':this.matches('[data-wp-support-slot]')?'support':this.matches('[data-wp-wait-slot]')?'waiting':this.matches('#wp-field-recovery')?'recovery':null;
  if(slot)shellWrites[slot]++;return html.set.call(this,value);
 }});
 window.setTimeout=(fn,ms,...args)=>{if(typeof fn!=='function')return native.timeout(fn,ms,...args);let id;id=native.timeout(function(...values){timers.delete(id);return fn.apply(this,values);},ms,...args);timers.set(id,'timeout');return id;};
 window.setInterval=(fn,ms,...args)=>{const id=native.interval(fn,ms,...args);timers.set(id,'interval');return id;};
 window.clearTimeout=id=>{timers.delete(id);native.clearTimeout(id);};
 window.clearInterval=id=>{timers.delete(id);native.clearInterval(id);};
 window.requestAnimationFrame=fn=>{let id;id=native.raf(time=>{frames.delete(id);fn(time);});frames.add(id);return id;};
 window.cancelAnimationFrame=id=>{frames.delete(id);native.caf(id);};
 const active=Symbol('observed');
 if(window.ResizeObserver){const Original=window.ResizeObserver;window.ResizeObserver=class extends Original{
  observe(node,opts){super.observe(node,opts);if(!this[active]){this[active]=true;observers++;}}
  disconnect(){super.disconnect();if(this[active]){this[active]=false;observers--;}}
 };}
 window.addEventListener('error',()=>errors++);
 window.addEventListener('unhandledrejection',()=>errors++);
 window.__wpLifecycleProbe={
  counts:()=>({timers:timers.size,intervals:[...timers.values()].filter(x=>x==='interval').length,frames:frames.size,observers,errors,shellWrites:{...shellWrites},regions:window.WorkPulseReact?.activeRegions().sort()||[]}),
  // Native timers/frames for the probe itself are deliberately not counted.
  settle:ms=>new Promise(ok=>native.timeout(ok,ms)),
  paint:()=>new Promise(ok=>native.raf(()=>native.raf(ok))),
  frame:()=>new Promise(ok=>native.raf(ok))
 };
}
const probeSource='('+installProbe.toString()+')()';
const routesReady={overview:'react-report',attendance:'react-attendance',entry:'react-journal',insights:'react-report',settings:'react-settings',history:'react-history'};
async function runCycle(routes,markers,checkVisibility){
 const p=window.__wpLifecycleProbe,latencies=[];
 const shell=document.querySelector('[data-wp-shell=react]');
 if(!shell)throw Error('missing authenticated/local shell');
 for(const route of routes){
  const button=document.querySelector(route==='history'?'.wp-daily-section-head [data-view=history]':'.nav-list [data-view="'+(route==='entry'?'attendance':route)+'"]');
  if(!button)throw Error('missing route '+route);
  const start=performance.now();
  button.click();
  const limit=performance.now()+5000;
  while(!document.querySelector('[data-'+markers[route]+'=true]')||document.querySelector('#page-content')?.getAttribute('aria-busy')==='true'){
   if(performance.now()>limit)throw Error('route not ready '+route);await p.settle(10);
  }
  if(['attendance','entry'].includes(route))document.querySelector('[data-action=daily-tab][data-value="'+(route==='entry'?'journal':'attendance')+'"]')?.click();
  await p.paint();
  if(shell!==document.querySelector('[data-wp-shell=react]'))throw Error('shell recreated '+route);
  latencies.push(Math.round(performance.now()-start));
  if(route==='history'){
   const input=document.querySelector('[data-filter=query]');
   if(!input)throw Error('history search absent');
   input.value='測試';input.dispatchEvent(new Event('input',{bubbles:true}));
   input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));
  }
 }
 // Exercise focusout, history debounce, and observer disconnect/resume in same document.
 if(checkVisibility){
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
  try{
   document.dispatchEvent(new Event('visibilitychange'));
   if(p.counts().observers!==0)throw Error('observer remained active while hidden');
   Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
   document.dispatchEvent(new Event('visibilitychange'));
   if(p.counts().observers!==(innerWidth<=900?1:0))throw Error('observer failed to restore');
  }finally{delete document.visibilityState;}
 }
 const c=p.counts();
 if(c.regions.join(',')!=='desktop,header,history,mobile'||c.observers!==(innerWidth<=900?1:0)||c.errors)throw Error('unexpected live resources '+JSON.stringify(c));
 return latencies;
}

// Real-clock motion diagnostics before warmup, so the baseline is not contaminated.
async function measureDesktopMotion(){
 const p=window.__wpLifecycleProbe,main=document.querySelector('.main'),frames=[],count=20;
 const logos=[...document.querySelectorAll('.wp-company-rail img.wp-company-logo')];
 if(logos.length!==2)throw Error('desktop logo count '+logos.length);
 // Real-time image decode; CDP's command timeout bounds a stalled browser.
 await Promise.all(logos.map(async img=>{
  try{await img.decode();}catch(e){throw Error('desktop logo decode failed: '+img.closest('[data-company]')?.dataset.company+' '+e.message);}
  if(img.naturalWidth!==64||img.naturalHeight!==64)throw Error('desktop logo dimensions '+img.naturalWidth+'x'+img.naturalHeight);
 }));
 const logoDimensions=logos.map(img=>({company:img.closest('[data-company]')?.dataset.company,width:img.naturalWidth,height:img.naturalHeight}));
 if(!matchMedia('(prefers-reduced-motion:no-preference)').matches)return {skipped:'reduced motion',logoDimensions};
 let peakNodes=0,previous=await p.frame();
 for(let i=0;i<count;i++){
  main.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,button:0,clientX:120+i,clientY:100}));
  peakNodes=Math.max(peakNodes,document.querySelectorAll('.wp-click-ripple').length);
  const now=await p.frame();frames.push(now-previous);previous=now;
 }
 await p.settle(450);await p.paint();
 const remaining=document.querySelectorAll('.wp-click-ripple').length;
 if(peakNodes!==1||remaining!==0)throw Error('desktop motion resource regression '+JSON.stringify({peakNodes,remaining}));
 const activeMotion=()=>document.getAnimations().filter(a=>a.id?.startsWith('wp-motion-'));
 const person=document.querySelector('[data-action=person-menu]');
 if(!person)throw Error('motion person menu missing');
 // Real-clock open/close/reopen; no data write and no artificial animation API.
 person.click();
 if(!activeMotion().some(a=>a.id==='wp-motion-feedback'))throw Error('person menu feedback missing');
 person.click();
 if(activeMotion().some(a=>a.id==='wp-motion-feedback'))throw Error('closed menu retained feedback');
 person.click();
 main.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,button:0,clientX:120,clientY:100}));
 // Outside click closes menu. Reopen then hide while both feedback and ring are active.
 person.click();
 Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
 try{
  document.dispatchEvent(new Event('visibilitychange'));
  if(activeMotion().length||document.querySelectorAll('.wp-click-ripple').length||!document.documentElement.classList.contains('wp-motion-suspended'))throw Error('hidden motion resources retained');
  main.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,button:0,clientX:120,clientY:100}));
  if(activeMotion().length)throw Error('hidden click created animation');
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
  document.dispatchEvent(new Event('visibilitychange'));
  if(document.documentElement.classList.contains('wp-motion-suspended'))throw Error('motion did not resume');
 }finally{delete document.visibilityState;}
 const openMenu=document.querySelector('.wp-person-menu:not([hidden])');if(openMenu)person.click();
 await p.settle(300);await p.paint();
 if(activeMotion().length)throw Error('motion feedback retained after settle');
 // 在正式 bundle 的實際捲動容器測試 IO、靜止文字淡入及動畫釋放。
 await p.settle(850);
 const viewport=document.createElement('div');viewport.style.cssText='position:fixed;top:30px;left:30px;width:300px;height:180px;overflow:auto;z-index:9000;background:white;scroll-behavior:auto';
 viewport.innerHTML='<div style="height:1100px"></div><section data-wp-motion-section style="height:65px">區塊</section><p data-wp-motion-text-only style="height:35px">文字</p>';
 const [block,copy]=viewport.querySelectorAll('[data-wp-motion-section],[data-wp-motion-text-only]'),recorded=new Map();
 for(const el of [block,copy]){const animate=el.animate.bind(el);el.animate=(keyframes,options)=>{recorded.set(el,keyframes);return animate(keyframes,options);};}
 const waitFor=async(fn,label)=>{for(let i=0;i<40;i++){if(fn())return;await p.settle(50);}throw Error(label);};
 document.querySelector('#page-content').append(viewport);
 try{
  await waitFor(()=>[block,copy].every(el=>el.dataset.wpMotionState==='pending'),'formal offscreen pending');
  if(recorded.size)throw Error('offscreen element animated before scrolling');
  viewport.scrollTop=viewport.scrollHeight;
  await waitFor(()=>[block,copy].every(el=>el.dataset.wpMotionState==='revealed'),'formal viewport reveal');
  if(!recorded.get(block)?.[0].translate||recorded.get(copy)?.some(frame=>Object.keys(frame).some(key=>key!=='opacity'))||recorded.get(copy)?.[0].opacity!==0)throw Error('formal reveal frames');
  await p.settle(850);
  if(Number(document.documentElement.dataset.wpMotionActive)!==0||Number(document.documentElement.dataset.wpMotionPeak)>18)throw Error('formal viewport budget/cleanup');
 }finally{viewport.remove();}
 const sorted=frames.slice().sort((a,b)=>a-b);
 return {logoDimensions,clicks:count,peakNodes,remainingNodes:remaining,frameMedianMs:sorted[Math.floor(sorted.length/2)],frameP95Ms:sorted[Math.ceil(sorted.length*.95)-1],frameMaxMs:sorted.at(-1),frames,menuFeedback:'passed',backgroundCleanup:'passed',viewportReveal:'passed',remainingEffects:activeMotion().length};
}
async function connectCdp(url){
 const socket=new WebSocket(url),pending=new Map();let sequence=0,closed=false;
 await new Promise((ok,bad)=>{const timer=setTimeout(()=>bad(Error('CDP websocket connection timeout')),10000);socket.addEventListener('open',()=>{clearTimeout(timer);ok();},{once:true});socket.addEventListener('error',()=>{clearTimeout(timer);bad(Error('CDP websocket connection failed'));},{once:true});});
 socket.addEventListener('message',e=>{const v=JSON.parse(e.data);const p=pending.get(v.id);if(!p)return;pending.delete(v.id);clearTimeout(p.timer);v.error?p.bad(Error(v.error.message)):p.ok(v.result);});
 socket.addEventListener('close',()=>{closed=true;for(const p of pending.values()){clearTimeout(p.timer);p.bad(Error('CDP disconnected'));}pending.clear();});
 function call(method,params={}){
  if(closed)return Promise.reject(Error('CDP closed'));
  return new Promise((ok,bad)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);bad(Error('CDP timeout '+method));},30000);pending.set(id,{ok,bad,timer});try{socket.send(JSON.stringify({id,method,params}));}catch(e){clearTimeout(timer);pending.delete(id);bad(e);}});
 }
 return {call,close:()=>socket.close()};
}
async function evaluate(cdp,expression){
 const v=await cdp.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
 if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);
 return v.result.value;
}
async function waitForDevTools(profile){
 for(let i=0;i<100;i++){
  try{const [port]=(await readFile(join(profile,'DevToolsActivePort'),'utf8')).trim().split('\n');
   const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(2000)})).json();
   const page=targets.find(x=>x.type==='page'&&x.webSocketDebuggerUrl);if(page)return page.webSocketDebuggerUrl;
  }catch{}
  await delay(100);
 }
 throw Error('Chrome DevTools port not ready');
}
async function stopChrome(child){
 if(child&&child.exitCode===null&&child.signalCode===null){
  child.kill('SIGTERM');await Promise.race([new Promise(ok=>child.once('exit',ok)),delay(2000)]);
  if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await Promise.race([new Promise(ok=>child.once('exit',ok)),delay(1000)]);}
 }
}
async function sample(cdp,cycle){
 // Settle all app debounces before measuring a consistent final history route.
 await evaluate(cdp,'window.__wpLifecycleProbe.settle(300)');
 const before=await cdp.call('Runtime.getHeapUsage');
 await cdp.call('HeapProfiler.collectGarbage');await cdp.call('HeapProfiler.collectGarbage');
 const heap=await cdp.call('Runtime.getHeapUsage'),dom=await cdp.call('Memory.getDOMCounters');
 const counts=await evaluate(cdp,'window.__wpLifecycleProbe.counts()');
 return {cycle,heapBeforeBytes:before.usedSize,heapAfterBytes:heap.usedSize,heapTotalBytes:heap.totalSize,documents:dom.documents,nodes:dom.nodes,listeners:dom.jsEventListeners,...counts};
}

// Separate visual pass after measured lifecycle samples. Local fixture only; no real GAS or data.
async function desktopReviewStep(route){
 const p=window.__wpLifecycleProbe;
 if(route==='dispatch'){
  document.querySelector('.wp-company-rail [data-company=dian]')?.click();
 }else if(route==='capture'){
  const fill=(key,value,index)=>{
   const node=document.querySelector('[data-brief-field="'+key+'"]'+(index===undefined?'':'[data-index="'+index+'"]'));
   if(!node)throw Error('review missing brief field '+key);
   node.value=value;node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}));
  };
  fill('date','2026-12-09');fill('location','示範工程現場');fill('work','放樣與尺寸確認',0);fill('people','測試員工',0);fill('note','範例資料，非正式工作單');
  document.querySelector('[data-action=brief-preview]')?.click();
 }else if(route!=='overview'){
  const button=document.querySelector(route==='history'?'.wp-daily-section-head [data-view=history]':'.nav-list [data-view="'+(route==='entry'?'attendance':route)+'"]');
  if(!button)throw Error('review missing route '+route);
  button.click();
 }
 const selectors={overview:'[data-react-report=true]',insights:'[data-react-report=true]',attendance:'[data-react-attendance=true]',entry:'[data-react-journal=true]',history:'[data-react-history=true]',settings:'[data-react-settings=true]',dispatch:'.wp-brief-editor',capture:'.wp-brief-card'};
 const deadline=performance.now()+5000;
 while(!document.querySelector(selectors[route])||document.querySelector('#page-content')?.getAttribute('aria-busy')==='true'){
  if(performance.now()>deadline)throw Error('review readiness '+route);
  await p.settle(10);
 }
 window.scrollTo({top:0,behavior:'instant'});
 if(['attendance','entry'].includes(route))document.querySelector('[data-action=daily-tab][data-value="'+(route==='entry'?'journal':'attendance')+'"]')?.click();
 if(route==='entry')document.querySelector('.wp-daily-journal')?.scrollIntoView({block:'start',behavior:'instant'});
 await document.fonts.ready;await p.settle(350);await p.paint();
 const main=document.querySelector('.main'),bodyStyle=getComputedStyle(document.body),docWidth=document.documentElement.scrollWidth;
 const date=document.querySelector('.top-actions .tiny-date'),nav=document.querySelector('.wp-top-features');
 const capture=route==='capture',dispatch=route==='dispatch';
 const rect=node=>{const r=node.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)};};
 if(!main||bodyStyle.backgroundColor!=='rgb(255, 255, 255)'||docWidth>innerWidth+2)throw Error('review page overflow or canvas '+route+' '+docWidth+'/'+innerWidth);
 if(!capture&&!dispatch&&(!date||getComputedStyle(date).whiteSpace!=='nowrap'||date.scrollWidth>date.clientWidth+2||!document.querySelector('.wp-person-trigger')))throw Error('review date/person layout '+route);
 if(!capture&&(!nav||getComputedStyle(nav).display==='none'||nav.querySelectorAll('[aria-current=page]').length!==1))throw Error('review navigation '+route);
 const alignment={};
 if((route==='overview'||route==='insights')&&innerWidth>=1024){
  const fields=[...document.querySelectorAll('.report-filter-grid .input')];
  if(fields.length!==7)throw Error('review report filter count');
  const boxes=fields.map(rect),rows=new Set(boxes.map(b=>b.y));
  if(rows.size!==2||boxes.some(b=>b.height<44||b.width<=0||b.x+b.width>innerWidth+2))throw Error('review report filters not compact or readable '+JSON.stringify(boxes));
  alignment.reportFilterRows=rows.size;alignment.reportFields=boxes;
 }
 if((route==='overview'||route==='insights')&&(document.querySelector('[data-wp-workspace-tabs],.wp-desktop-overview')||nav.querySelector('[data-view=overview]')||nav.querySelector('[aria-current=page]')?.dataset.view!=='insights'))throw Error('review duplicate desktop workspace');
 if(!capture){
  const active=nav.querySelector('[aria-current=page]'),glyph=active?.querySelector('.icon');
  if(!glyph||getComputedStyle(glyph).color!==getComputedStyle(active).color||getComputedStyle(glyph).color!=='rgb(255, 255, 255)')throw Error('review selected navigation icon contrast '+route);
  alignment.activeIcon=getComputedStyle(glyph).color;
  const buttons=[...document.querySelectorAll('.wp-company-rail .wp-company-button:not(:disabled)')];
  for(const button of buttons){
   const logo=button.querySelector('.wp-company-logo'),label=button.querySelector('span:not(.wp-company-logo)');
   if(!logo||!label)throw Error('review company label missing');
   const a=logo.getBoundingClientRect(),b=label.getBoundingClientRect();
   if(Math.abs(a.top+a.height/2-b.top-b.height/2)>2)throw Error('review company label vertical alignment');
  }
  alignment.companyLabels=buttons.length;
 }
 if(route==='entry'){
  const category=document.querySelector('[data-field=category]'),project=document.querySelector('[data-field=project]'),result=document.querySelector('[data-field=result]'),status=document.querySelector('[data-field=status]'),hours=document.querySelector('[data-field=hours]');
  // 合併後雙欄表單：類型、專案同列；文字欄各自滿寬；狀態與時數同列。
  const fields=[category,project,status,hours,document.querySelector('[data-field=description]'),result];
  if(fields.some(node=>!node))throw Error('review journal compact fields missing');
  const boxes=fields.map(node=>node.getBoundingClientRect()),head=boxes.slice(0,2),tail=boxes.slice(2,4),[description,output]=boxes.slice(4);
  const badRow=row=>row.some((r,i)=>Math.abs(r.top-row[0].top)>1||Math.abs(r.bottom-row[0].bottom)>1||r.height<44||r.width<44||i>0&&r.left<row[i-1].right-1);
  if(badRow(head)||badRow(tail)||description.top<head[0].bottom||output.top<description.bottom||tail[0].top<output.bottom||Math.abs(description.left-head[0].left)>1||Math.abs(output.right-head[1].right)>1)throw Error('review daily journal alignment '+JSON.stringify(fields.map(rect)));
  alignment.journalFields=fields.map(rect);
 }
 if(route==='attendance'&&innerWidth>=1360){
  const editor=document.querySelector('[data-daily-panel=attendance]>.att-editor'),calendar=document.querySelector('.att-layout>.att-calendar');
  if(!editor||!calendar)throw Error('review attendance panels missing');
  const a=editor.closest('.wp-daily-editors').getBoundingClientRect(),b=calendar.getBoundingClientRect();
  if(Math.abs(a.top-b.top)>1||b.right>a.left+1||a.width<=0||b.width<=0)throw Error('review daily attendance columns alignment');
  alignment.attendancePanels=[rect(editor),rect(calendar)];
 }
 if(capture){
  const card=document.querySelector('.wp-brief-card');
  if(card.querySelector('input,select,textarea,button')||document.querySelector('.wp-brief-editor,.wp-brief-roster')||getComputedStyle(document.querySelector('.sidebar')).display!=='none'||getComputedStyle(nav).display!=='none')throw Error('review capture isolation');
 }
 return {route,width:innerWidth,height:innerHeight,documentWidth:docWidth,main:rect(main),date:capture||dispatch?null:rect(date),navigation:capture?null:rect(nav),captureIsolated:capture?true:null,alignment};
}
// Inspect fonts actually used for the rendered Chinese heading, not merely the CSS font stack.
async function reviewHeadingFonts(cdp,route){
 const {root:documentRoot}=await cdp.call('DOM.getDocument',{depth:0});
 const selector=route==='capture'?'#wp-brief-title':route==='dispatch'?'.wp-brief-editor-title h2':'.topbar .page-title';
 const {nodeId}=await cdp.call('DOM.querySelector',{nodeId:documentRoot.nodeId,selector});
 if(!nodeId)throw Error('review heading missing '+route);
 const {fonts}=await cdp.call('CSS.getPlatformFontsForNode',{nodeId});
 if(!fonts.some(font=>font.glyphCount>0&&/Noto (?:Sans|Serif) (?:CJK|TC)|Microsoft JhengHei|PingFang|WenQuanYi|AR PL/i.test(font.familyName)))
  throw Error('review missing rendered CJK font '+route+' '+JSON.stringify(fonts));
 return fonts.map(({familyName,glyphCount})=>({familyName,glyphCount}));
}
async function captureDesktopReview(cdp,root,url){
 const out=join(root,'artifacts','desktop-ui'),records=[];
 await mkdir(out,{recursive:true});
 await cdp.call('DOM.enable');await cdp.call('CSS.enable');
 for(const width of [1024,1366]){
  const height=900;
  await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await cdp.call('Page.navigate',{url:url+'?desktop-review='+width+'#/overview'});
  let ready=false;
  for(let i=0;i<100;i++){
   try{ready=await evaluate(cdp,'location.search==="?desktop-review='+width+'"&&!!document.querySelector("[data-react-report=true]")');}catch(e){if(!/context|navigat/i.test(String(e)))throw e;}
   if(ready)break;await delay(100);
  }
  if(!ready)throw Error('desktop review initial readiness '+width);
  for(const route of ['overview','insights','attendance','entry','history','settings','dispatch','capture']){
   const geometry=await evaluate(cdp,'('+desktopReviewStep.toString()+')('+JSON.stringify(route)+')');
   const headingFonts=await reviewHeadingFonts(cdp,route);
   const shot=await cdp.call('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
   const bytes=Buffer.from(shot.data,'base64');
   if(bytes.length<24||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(16)!==width||bytes.readUInt32BE(20)!==height)throw Error('desktop review PNG dimensions '+width+' '+route);
   const filename=width+'-'+route+'.png';
   await writeFile(join(out,filename),bytes);records.push({...geometry,headingFonts,filename});
   await writeFile(join(out,'layout-report.json'),JSON.stringify({scope:'synthetic local data; viewport screenshots; human visual review still required',records},null,2)+'\n');
  }
 }
 console.log('Desktop visual review artifacts: '+records.length+' viewport PNGs; no real company data');
 return records.length;
}

async function runViewport(browser,root,url,viewport,result,profileName){
 const config=lifecycleProfile(profileName),checkpoints=new Set(lifecycleCheckpoints(profileName));
 const profile=await mkdtemp(join(tmpdir(),'wp-lifecycle-'));let child,cdp;
 try{
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--disable-extensions','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{cwd:root,stdio:'ignore'});
  child.on('error',e=>{result.chromeError=String(e);});
  cdp=await connectCdp(await waitForDevTools(profile));
  result.browser=await cdp.call('Browser.getVersion');
  await cdp.call('Page.enable');
  await cdp.call('Emulation.setDeviceMetricsOverride',{width:viewport.width,height:viewport.height,deviceScaleFactor:1,mobile:false});
  await cdp.call('Page.addScriptToEvaluateOnNewDocument',{source:probeSource});
  await cdp.call('Page.navigate',{url:url+'#/overview'});
  let ready=false;for(let i=0;i<100;i++){
   try{ready=await evaluate(cdp,'!!document.querySelector("'+'[data-react-report=true]'+'")');}catch(e){if(!/context|navigat/i.test(String(e)))throw e;}
   if(ready)break;await delay(100);
  }
  if(!ready)throw Error('workspace home readiness timed out');
  if(viewport.name==='desktop'){result.motion=await evaluate(cdp,'('+measureDesktopMotion.toString()+')()');console.log('MOTION desktop '+JSON.stringify(result.motion));}
  const expression=visibility=>'('+runCycle.toString()+')('+JSON.stringify(viewport.routes)+','+JSON.stringify(routesReady)+','+visibility+')';
  for(let i=0;i<WARMUP;i++)await evaluate(cdp,expression(false));
  const started=Date.now();
  const takeSample=async cycle=>({...await sample(cdp,cycle),elapsedMs:Date.now()-started});
  result.samples.push(await takeSample(0));
  console.log('LIFECYCLE '+viewport.name+' warm baseline '+JSON.stringify(result.samples[0]));
  for(let i=1;i<=config.cycles;i++){
   result.navigationMs.push(...await evaluate(cdp,expression(i%5===0)));
   if(checkpoints.has(i)){
    const s=await takeSample(i);result.samples.push(s);
    console.log('LIFECYCLE '+viewport.name+' cycle '+i+' '+JSON.stringify(s));
   }
  }
  // Keep the standard wait unchanged. Extended waits run in Node to avoid the CDP command timeout.
  for(const [i,ms] of config.idleMs.entries()){
   console.log('LIFECYCLE '+viewport.name+' idle checkpoint '+(i+1)+' waitMs '+ms);
   if(profileName==='standard')await evaluate(cdp,'window.__wpLifecycleProbe.settle('+ms+')');
   else await delay(ms);
   const s=await takeSample(config.cycles+i+1);result.samples.push(s);
   console.log('LIFECYCLE '+viewport.name+' idle '+(i+1)+' '+JSON.stringify(s));
  }
  result.summary=evaluateLifecycleSamples(result.samples,{mobile:viewport.name==='mobile',navigationMs:result.navigationMs,profile:profileName});
  console.log('LIFECYCLE '+viewport.name+' summary '+JSON.stringify(result.summary));
  if(result.summary.violations.length)throw Error(result.summary.violations.join('; '));
  if(viewport.name==='desktop'&&profileName==='standard')result.desktopReviewScreenshots=await captureDesktopReview(cdp,root,url);
 }finally{cdp?.close();await stopChrome(child);await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
export async function browserLifecycleStress(browser,root,applicationCode,profileName='standard'){
 const config=lifecycleProfile(profileName);
 const report={schemaVersion:2,profile:profileName,scope:'local synthetic fixture; real Chromium CDP; synthetic visibility',warmupCycles:WARMUP,measuredCycles:config.cycles,idleMs:config.idleMs,viewports:[],errors:[]};
 const html=injectApplicationBundle(await readFile(join(root,'index.html'),'utf8'),'/src/workpulse-app.js');
 const server=createServer(async(req,res)=>{
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   if(req.method!=='GET'){res.writeHead(405);res.end();return;}
   if(pathname==='/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(html);return;}
   if(pathname==='/src/workpulse-app.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(applicationCode);return;}
   const path=resolve(root,'.'+pathname),type={'.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}[extname(path)];
   if(!path.startsWith(resolve(root)+sep)||!type||!(pathname.startsWith('/styles/')||pathname==='/favicon.svg')){res.writeHead(404);res.end();return;}
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(await readFile(path));
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
 });
 try{
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  for(const viewport of viewports){
   const result={...viewport,samples:[],navigationMs:[]};report.viewports.push(result);
   try{await runViewport(browser,root,'http://127.0.0.1:'+server.address().port+'/index.html',viewport,result,profileName);}
   catch(e){result.error=String(e);report.errors.push(viewport.name+': '+String(e));console.error('LIFECYCLE '+result.error);}
  }
 }finally{
  server.closeAllConnections();await new Promise(ok=>server.close(ok));
  await mkdir(join(root,'artifacts'),{recursive:true});
  await writeFile(join(root,'artifacts',lifecycleArtifactName(profileName)),JSON.stringify(report,null,2)+'\n');
 }
 if(report.errors.length)throw Error('Browser lifecycle regression: '+report.errors.join('; '));
 console.log('Real Chromium lifecycle stress passed: 2 viewports, '+(config.cycles*viewports.reduce((total,v)=>total+v.routes.length,0))+' measured route switches, '+(config.cycles/5*2)+' visibility cycles');
 return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const browser=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(name=>spawnSync('which',[name],{encoding:'utf8'}).status===0);
 if(!browser)throw Error('Chromium not installed');
 const args=process.argv.slice(2);
 if(args.length>1||args.length===1&&args[0]!=='--soak')throw Error('Usage: lifecycle-stress.mjs [--soak]');
 await browserLifecycleStress(browser,root,await buildApplicationBundle(),args.length?'soak':'standard');
}

// 含 iframe、原生 Canvas 編碼的操作需用真實時鐘，待 DOM 明確回報再結束。
export async function realTimeRouteProbe(browser,root,url,width,height){
 const profile=await mkdtemp(join(tmpdir(),'wp-report-'));let child,cdp;
 try{
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-extensions','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{cwd:root,stdio:'ignore'});
  cdp=await connectCdp(await waitForDevTools(profile));
  await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await cdp.call('Page.navigate',{url});
  const deadline=Date.now()+25000;
  while(Date.now()<deadline){
   await delay(100);
   try{
    const result=await evaluate(cdp,'document.querySelector("#workpulse-smoke-result,#workpulse-smoke-error")?.outerHTML');
    if(result)return result;
   }catch(e){if(!/context|navigat/i.test(String(e)))throw e;}
  }
  throw Error('真實時間報表測試逾時 '+width+'px '+await evaluate(cdp,'JSON.stringify([document.readyState,window.__wpSmokeErrors,document.querySelectorAll("iframe").length])'));
 }finally{cdp?.close();await stopChrome(child);await rm(profile,{recursive:true,force:true,maxRetries:3});}
}
