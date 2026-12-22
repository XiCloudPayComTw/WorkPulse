// 共用可見範圍動畫：正式版與測試版共用動態規則，不攔截導覽、不修改業務資料。
export function installViewportMotion({preview=false,onScan=()=>{},onPause=()=>{}}={}){
 const doc=document,win=window,html=doc.documentElement;
 // 不支援觀察器時保留原本可閱讀的畫面，不阻斷啟動。
 if(!html?.dataset||typeof win.matchMedia!=='function'||typeof win.MutationObserver!=='function'||html.dataset.wpMotionInstalled)return;
 html.dataset.wpMotionInstalled='true';
 const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
 // 日誌三段操作區淡入即可，避免讀取或點擊時整張表單位移。
 const textSelector='h1,h2,h3,h4,h5,h6,p,.card-sub,.card-title,.surface-label,.page-desc,.stat-number,.metric strong,.status-big,.wp-brief-kicker,.wp-brief-week output,.wp-brief-field > span,.field-label,.section-title,.section-head,.wp-brief-editor-title,.wp-entry-context,.wp-journal-work,.wp-entry-save,.wp-journal-supplement,[data-wp-motion-text-only]';
 const textOnly=el=>el.matches(textSelector);
 const allSelectors=['#page-content :is(h4,h5,h6,p,.status-big,.wp-brief-kicker,.wp-brief-week output,.wp-brief-field > span,.field-label,.wp-brief-editor-title)','.workspace :is(h4,h5,h6,p)','#preview-role-panel :is(h1,h2,h3,p)','[data-wp-motion-text-only]','[data-wp-motion-section]','#page-content > section','#page-content > article','#page-content .card','#page-content .panel','#page-content .stat-card','#page-content .metric-card','#page-content .report-card','#page-content > div > section','#page-content .soft-card','#page-content .task-card','#page-content .history-record','#page-content .wp-entry-context','#page-content .wp-journal-work','#page-content .wp-journal-supplement','#page-content .wp-entry-save','#page-content .wp-brief-editor > *','#page-content .wp-brief-editor .section-head','#page-content .wp-brief-editor [data-brief-task]','#page-content .preview-dispatch-history > *','#preview-role-panel .role-workspace > *','#preview-role-panel .role-audit-row','.workspace .panel','.workspace .metric-card','.workspace .stat-card','.workspace .metric','.workspace .demand-main > *','.workspace .demand-side > *','#page-content h1','#page-content h2','#page-content h3','.workspace h1','.workspace h2','.workspace h3','#page-content .card-sub','#page-content .page-desc','#page-content .stat-number','#page-content .bar-fill','#page-content .progress-fill','#page-content .mini-chart-col','.workspace .metric strong','.workspace .metric p','.workspace .wp-polished-chart','.workspace .wp-polished-ring','#page-content .brief-history-detail','#page-content .history-detail','#page-content .brief-history-task','.workspace .section-title','#page-content .section-head','#page-content .wp-brief-meta','#page-content .wp-brief-field','#page-content .wp-brief-edit-task','#page-content .wp-brief-edit-actions','#page-content .att-panel','#page-content .att-salary-panel','#page-content .att-law-panel','#page-content .att-export-panel','#page-content .report-panel','#page-content .report-filter-grid','#page-content .report-summary-grid > *','.workspace .case-summary','.workspace .library-panel','.workspace .print-panel','.workspace .stock-panel','.workspace .demand-panel'];
 // 正式版只監看主內容，不掃描模擬工作區、測試面板或 iframe。
 const selector=(preview?allSelectors:allSelectors.filter(s=>s.startsWith('#page-content')&&!s.includes('preview-')).concat(['.main > .topbar h1','.main > .topbar h2','.main > .topbar .page-desc','#page-content .wp-design-tabs','#page-content .card-title','#page-content .surface-label','#page-content [data-wp-motion-section]','#page-content [data-wp-motion-text-only]'])).join(',');
 const seen=new WeakSet(),pending=new Set(),running=new Map(),orders=new WeakMap(),layoutAnimations=new WeakSet();
 const MAX_ACTIVE=18;let peak=0,reveals=0,skipped=0;
 html.dataset.wpMotionActive='0';html.dataset.wpMotionPeak='0';html.dataset.wpMotionReveals='0';html.dataset.wpMotionSkipped='0';
 const dirs=[['-34px 0','1'],['0 27px','.99'],['34px 0','1'],['0 -18px','.965']];
 const ease='cubic-bezier(.16,1,.3,1)';
 const scrollPositions=new WeakMap();let scrollDirection='down',scrollRate=0,lastScrollAt=-Infinity;
 html.dataset.wpMotionScrollDirection='down';html.dataset.wpMotionScrollPace='normal';
 let observer=null,mutations=null,queued=0,sequence=0,suspended=doc.visibilityState==='hidden',route='',scrollQueued=0,routeCount=0,flipTimer=0,flipCount=0;
 const flipSelector='[data-wp-flip-key],.brief-history-day[data-brief-history-date],.history-record:has([data-action=toggle-day][data-date])';
 html.dataset.wpMotionFlips='0';html.dataset.wpMotionInterruptions='0';let interruptions=0;
 function interrupt(){html.dataset.wpMotionInterruptions=String(++interruptions);}
 let scanCount=0,scanMax=0,visibilityCount=0,visibilityMax=0,frameRequest=0,frameStart=0,frameLast=0,frameIntervals=[];
 const measure=(kind,start)=>{const ms=performance.now()-start;if(kind==='scan'){scanCount++;scanMax=Math.max(scanMax,ms);html.dataset.wpMotionScanCount=String(scanCount);html.dataset.wpMotionScanMaxMs=scanMax.toFixed(2);}else{visibilityCount++;visibilityMax=Math.max(visibilityMax,ms);html.dataset.wpMotionVisibilityCount=String(visibilityCount);html.dataset.wpMotionVisibilityMaxMs=visibilityMax.toFixed(2);}};
 function endSample(){if(frameRequest)win.cancelAnimationFrame(frameRequest);frameRequest=0;frameStart=frameLast=0;const values=frameIntervals.slice().sort((a,b)=>a-b);frameIntervals=[];if(!values.length)return;html.dataset.wpMotionFrameSamples=String(values.length);html.dataset.wpMotionFrameP95Ms=values[Math.ceil(values.length*.95)-1].toFixed(2);html.dataset.wpMotionFrameMaxMs=values.at(-1).toFixed(2);}
 function sampleFrame(now){frameRequest=0;if(doc.hidden||suspended||reduced.matches){endSample();return;}if(!frameStart)frameStart=now;if(frameLast&&now>frameLast)frameIntervals.push(now-frameLast);frameLast=now;if(frameIntervals.length>=60||now-frameStart>=1800){endSample();return;}frameRequest=win.requestAnimationFrame(sampleFrame);}
 function startSample(){if(preview&&!frameRequest&&!doc.hidden&&!reduced.matches&&!suspended){frameIntervals=[];frameStart=frameLast=0;frameRequest=win.requestAnimationFrame(sampleFrame);}}
 let parentDoc=null,parentWin=null;try{if(preview&&win.parent!==win&&win.frameElement){parentWin=win.parent;parentDoc=parentWin.document;}}catch{}
 const excluded=el=>el.closest('[hidden],[inert],.wp-dispatch-capture-mode,[data-wp-motion-off],dialog,[role=dialog],.wp-preview-sliding,#nav,.rail,.sidebar,.topbar,[draggable=true]')||el.closest('details:not([open])')&&!el.matches('details,summary');
 const capture=()=>!!doc.querySelector('.wp-dispatch-capture-mode');
 function visible(el){
  if(!el.isConnected||excluded(el)||!el.getClientRects().length)return false;
  const r=el.getBoundingClientRect();let l=Math.max(0,r.left),t=Math.max(0,r.top),right=Math.min(win.innerWidth,r.right),bottom=Math.min(win.innerHeight,r.bottom);
  if(right-l<=1||bottom-t<=1)return false;
  for(let a=el.parentElement;a&&a!==doc.body&&a!==html;a=a.parentElement){const s=win.getComputedStyle(a);if(/auto|scroll|hidden|clip/.test(s.overflowX+' '+s.overflowY)){const b=a.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(s.overflowX)){l=Math.max(l,b.left);right=Math.min(right,b.right);}if(/auto|scroll|hidden|clip/.test(s.overflowY)){t=Math.max(t,b.top);bottom=Math.min(bottom,b.bottom);}}}
  if(parentWin&&win.frameElement){const f=win.frameElement.getBoundingClientRect();l=Math.max(l,-f.left);t=Math.max(t,-f.top);right=Math.min(right,parentWin.innerWidth-f.left);bottom=Math.min(bottom,parentWin.innerHeight-f.top);}
  return right-l>1&&bottom-t>1;
 }
 function report(){html.dataset.wpMotionActive=String(running.size);html.dataset.wpMotionPeak=String(peak);html.dataset.wpMotionReveals=String(reveals);html.dataset.wpMotionSkipped=String(skipped);}
 function stop(el){const a=running.get(el);if(a){running.delete(el);layoutAnimations.delete(el);a.onfinish=a.oncancel=null;a.cancel();report();}el.dataset.wpMotionState='revealed';}
 function stopAll(){for(const el of [...running.keys()])stop(el);}
 function play(el,frames,options,priority=false){
  if(suspended||reduced.matches||capture()||doc.visibilityState==='hidden'||typeof el.animate!=='function'||el.contains(doc.activeElement))return;
  if(textOnly(el)){frames=[{opacity:0},{opacity:1}];options={duration:360,easing:'ease-out',fill:'backwards'};el.dataset.wpMotionText='fade';el.dataset.wpMotionLayer='text';}
  if(running.has(el))stop(el);
  for(const [node] of running)if(!node.isConnected||excluded(node))stop(node);
  // 使用者觸發的排版變動優先於裝飾性動畫。
  if(priority&&running.size>=MAX_ACTIVE){const victim=[...running.keys()].find(node=>!layoutAnimations.has(node)&&!textOnly(node))||[...running.keys()].find(node=>!layoutAnimations.has(node));if(victim)stop(victim);}
  if(running.size>=MAX_ACTIVE){skipped++;report();return false;}
  let a;try{a=el.animate(frames,options);}catch{return;}
  running.set(el,a);if(priority)layoutAnimations.add(el);peak=Math.max(peak,running.size);report();startSample();
  a.onfinish=a.oncancel=()=>{if(running.get(el)===a){running.delete(el);layoutAnimations.delete(el);report();}};
  return true;
 }
 function motionProfile(el){
  if(el.closest('.wp-brief-editor,.wp-entry-main,.att-editor,.att-panel'))return 'form';
  if(el.closest('.preview-dispatch-history,#history-results,.brief-history-day,.history-record'))return 'history';
  if(el.closest('#preview-role-panel'))return 'settings';
  if(el.closest('.wp-polished-chart,.wp-polished-ring,.metric,.stat-card,.report-panel,.report-summary-grid,.demand-chart'))return 'insight';
  if(el.closest('.workspace .project-grid,.workspace .library-panel,.workspace .print-panel,.workspace .stock-panel'))return 'workspace';
  return 'surface';
 }
 function reveal(el){
  if(!pending.has(el))return;
  observer?.unobserve(el);pending.delete(el);seen.add(el);el.dataset.wpMotionState='revealed';reveals++;report();
  if(excluded(el)||!el.isConnected||doc.visibilityState==='hidden')return;
  const recent=performance.now()-lastScrollAt<220,reverse=recent&&scrollDirection==='up',fast=recent&&scrollRate>2.5;
  const heading=textOnly(el),i=(Number(el.dataset.wpMotionOrder)||0)+(reverse?2:0),d=dirs[i%4];
  el.dataset.wpMotionTravel=String(i%4);el.dataset.wpMotionPace=fast?'fast':'normal';
  const profile=motionProfile(el);el.dataset.wpMotionProfile=profile;
  if(el.matches('.wp-polished-chart,.wp-polished-ring'))return; // 由 CSS 精確繪製圖表進場。
  if(heading){
   el.dataset.wpMotionText='fade';el.dataset.wpMotionLayer='text';
   play(el,[{opacity:0},{opacity:1}],{duration:360,easing:'ease-out',fill:'backwards'});return;
  }
  if(el.matches('.bar-fill,.progress-fill,.mini-chart-col')){
   const vertical=el.matches('.mini-chart-col');play(el,[{scale:vertical?'1 .02':'.02 1',transformOrigin:vertical?'bottom center':'left center'},{scale:'1 1',transformOrigin:vertical?'bottom center':'left center'}],{duration:740,delay:Math.min(i%4*35,105),easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});return;
  }
  if(!heading&&el.getBoundingClientRect().height>win.innerHeight*1.35)return; // 避免整個過長表單或清單動畫化。
  const nested=!!el.parentElement?.closest('[data-wp-motion-state=revealed]'),delay=fast?Math.min(i%4*12,36):Math.min(i%4*46+(nested?35:0),173);
  const compact=profile==='form'||profile==='history'||profile==='settings';
  const shift=compact?['-14px 0','0 13px','14px 0','0 -9px'][i%4]:nested?['-12px 0','0 12px','12px 0','0 -8px'][i%4]:d[0];
  el.dataset.wpMotionLayer=heading?'text':nested?'detail':'surface';

  play(el,[{opacity:compact ? .45:nested ? .45 : .12,translate:shift,scale:compact||nested?'1':d[1]},{opacity:1,translate:'0 0',scale:'1'}],{duration:fast?300:compact?410:nested?440:620,delay:compact?Math.min(delay,80):delay,easing:ease,fill:'backwards'});
 }
 function checkVisible(){
  scrollQueued=0;if(suspended||doc.visibilityState==='hidden')return;const started=performance.now();
  for(const el of [...pending]){if(!el.isConnected||excluded(el)){observer?.unobserve(el);pending.delete(el);delete el.dataset.wpMotionState;}else if(visible(el))reveal(el);}
  measure('visibility',started);
 }
 function queueVisibility(){if((preview||!observer)&&!scrollQueued&&!suspended)scrollQueued=win.setTimeout(checkVisible,16);}
 function trackScroll(e){
  const target=e.target?.nodeType===9?e.target.scrollingElement:e.target;
  if(target&&typeof target.scrollTop==='number'){
   const now=performance.now(),y=target.scrollTop,prior=scrollPositions.get(target);scrollPositions.set(target,{y,now});
   if(prior&&Math.abs(y-prior.y)>1){scrollDirection=y>prior.y?'down':'up';scrollRate=Math.abs(y-prior.y)/Math.max(now-prior.now,16);lastScrollAt=now;html.dataset.wpMotionScrollDirection=scrollDirection;html.dataset.wpMotionScrollPace=scrollRate>2.5?'fast':'normal';}
  }
  queueVisibility();
 }
 function routeKey(){
  if(doc.querySelector('.workspace #content'))return 'artwork:'+String(doc.body.dataset.view||doc.querySelector('#nav [aria-current=page]')?.dataset.tab||'');
  const main=doc.querySelector('.main');if(!main)return '';
  const company=doc.querySelector('.sidebar [data-company][aria-pressed=true]')?.dataset.company||'';
  const view=main.classList.contains('wp-preview-admin-open')?'settings':main.classList.contains('wp-preview-artwork-open')?'artwork':main.querySelector('[data-preview-dispatch-history]')?'dispatch-history':main.querySelector('.nav-list [aria-current=page],.nav-list .active')?.dataset.view||win.location.hash;
  return company+':'+view;
 }
 function routeTransition(){
  const next=routeKey();if(!next||next===route)return;
  const previous=route;route=next;if(!previous)return;
  win.clearTimeout(flipTimer);flipTimer=0;stopAll();html.dataset.wpMotionRoute=String(++routeCount);
  const target=doc.querySelector('.wp-preview-artwork-open #wp-preview-artwork-frame:not([hidden]),.wp-preview-admin-open #preview-role-panel:not([hidden]),#page-content h1,#page-content h2,.workspace #content h1,.workspace #content h2');
  if(preview&&target&&visible(target)){if(textOnly(target))play(target,[{opacity:0},{opacity:1}],{duration:360,easing:'ease-out',fill:'backwards'});else play(target,[{opacity:.55,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:300,easing:'cubic-bezier(.2,.8,.2,1)'});}
 }
 function layoutKey(el){return el.dataset.wpFlipKey||el.dataset.briefHistoryDate||el.querySelector('[data-action=toggle-day][data-date]')?.dataset.date||'';}
 function layoutSnapshot(){
  const result=new Map();
  for(const el of doc.querySelectorAll(flipSelector)){
   if(result.size>=40)break;if(textOnly(el)||excluded(el))continue;
   const key=layoutKey(el);if(!key)continue;
   if(running.has(el))stop(el);
   if(!visible(el))continue;
   const r=el.getBoundingClientRect();result.set(key,{x:r.left,y:r.top});
  }
  return result;
 }
 function moveLayout(before){
  if(reduced.matches||capture()||suspended)return;
  for(const el of doc.querySelectorAll(flipSelector)){
   const first=before.get(layoutKey(el));if(!first||textOnly(el)||excluded(el)||el.contains(doc.activeElement))continue;
   if(running.has(el))stop(el);
   if(!visible(el))continue;
   const last=el.getBoundingClientRect(),dx=first.x-last.left,dy=first.y-last.top;
   if(Math.abs(dx)+Math.abs(dy)<2||Math.abs(dx)+Math.abs(dy)>800)continue;
   observer?.unobserve(el);pending.delete(el);seen.add(el);el.dataset.wpMotionState='revealed';
   if(play(el,[{translate:dx+'px '+dy+'px'},{translate:'0 0'}],{duration:380,easing:ease,fill:'backwards'},true)){el.dataset.wpMotionFlip='true';html.dataset.wpMotionFlips=String(++flipCount);}
  }
 }
 doc.addEventListener('click',e=>{
  if(reduced.matches||capture()||suspended||!e.target.closest?.('[data-wp-motion-layout],[data-action=toggle-day],.brief-history-day summary,[data-action=brief-local-month]'))return;
  const before=layoutSnapshot();if(!before.size)return;
  win.clearTimeout(flipTimer);flipTimer=win.setTimeout(()=>{flipTimer=0;moveLayout(before);},0);
 },true);
 function scan(){
  queued=0;if(suspended)return;const started=performance.now();routeTransition();onScan();
  if(capture())stopAll();
  for(const el of pending){if(!el.isConnected||excluded(el)){observer?.unobserve(el);pending.delete(el);delete el.dataset.wpMotionState;}}
  for(const el of running.keys()){if(!el.isConnected||excluded(el))stop(el);}
  for(const el of doc.querySelectorAll(selector)){
   if(seen.has(el)||pending.has(el)||excluded(el)||!el.getClientRects().length)continue;
   const chartRoot=el.matches('svg.wp-polished-chart');
   if(!chartRoot&&(el.matches('input,select,textarea,button,table,tbody,tr,iframe,svg')||el.closest('table,svg')))continue;
   const parent=el.parentElement,heading=textOnly(el);let order=sequence++;if(parent&&!heading){order=orders.get(parent)||0;orders.set(parent,order+1);}el.dataset.wpMotionOrder=String(order);
   el.dataset.wpMotionState='pending';pending.add(el);observer?.observe(el);
   if(reduced.matches||capture())reveal(el);
  }
  measure('scan',started);queueVisibility();
 }
 function schedule(){if(!queued&&!suspended)queued=win.setTimeout(scan,0);}
 function start(){
  if(mutations||doc.visibilityState==='hidden')return;
  suspended=false;
  if('IntersectionObserver' in win)observer=new win.IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting&&e.intersectionRatio>0&&(preview?visible(e.target):!excluded(e.target)))reveal(e.target);},{threshold:[0,.01]});
  mutations=new win.MutationObserver(schedule);mutations.observe(preview?doc.body:(doc.getElementById('app')||doc.body),{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','aria-current','aria-pressed','data-view']});schedule();
  doc.addEventListener('scroll',trackScroll,{capture:true,passive:true});win.addEventListener('resize',schedule);parentDoc?.addEventListener('scroll',trackScroll,{capture:true,passive:true});parentWin?.addEventListener('resize',queueVisibility);
 }
 function pause(){suspended=true;onPause();endSample();stopAll();observer?.disconnect();mutations?.disconnect();observer=null;mutations=null;win.clearTimeout(queued);win.clearTimeout(scrollQueued);win.clearTimeout(flipTimer);queued=scrollQueued=flipTimer=0;for(const el of pending){delete el.dataset.wpMotionState;}pending.clear();doc.removeEventListener('scroll',trackScroll,true);win.removeEventListener('resize',schedule);parentDoc?.removeEventListener('scroll',trackScroll,true);parentWin?.removeEventListener('resize',queueVisibility);}
 reduced.addEventListener('change',()=>{endSample();stopAll();if(reduced.matches){for(const el of [...pending])reveal(el);}else schedule();});
 function settleTarget(target){
  for(const el of [...running.keys()])if(el.contains(target))stop(el);
  for(const el of [...pending])if(el.contains(target)){observer?.unobserve(el);pending.delete(el);seen.add(el);el.dataset.wpMotionState='revealed';}
 }
 doc.addEventListener('focusin',e=>settleTarget(e.target));
 doc.addEventListener('pointerdown',e=>settleTarget(e.target),true);
 doc.addEventListener('keydown',e=>{if(['Enter',' ','Tab'].includes(e.key))settleTarget(e.target);},true);
 doc.addEventListener('click',e=>{
  if(e.target.closest?.('[data-action="navigate"],[data-action="workspace-select"],[data-preview-dispatch-history-entry],[data-preview-dian-settings],.wp-demo-artwork-entry,#nav [data-tab],[data-action*="capture"],[data-action*="screenshot"],[data-action="brief-local-history"],[data-action="brief-local-back"]')){
   win.clearTimeout(flipTimer);flipTimer=0;stopAll();interrupt();schedule();
  }
 },true);
 doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden'){pause();}else{start();schedule();queueVisibility();}});
 win.addEventListener('hashchange',schedule);win.addEventListener('beforeprint',()=>{stopAll();onPause();});win.addEventListener('afterprint',schedule);
 win.addEventListener('pagehide',pause);win.addEventListener('pageshow',e=>{if(e.persisted)start();});
 start();
}
