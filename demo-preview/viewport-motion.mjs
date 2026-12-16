// Preview-only, dependency-free viewport choreography. Never hide content before JS runs.
export function installViewportMotion(){
 const doc=document,win=window,html=doc.documentElement;
 if(html.dataset.wpMotionInstalled)return;
 html.dataset.wpMotionInstalled='true';
 const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
 const selector=['#page-content > section','#page-content > article','#page-content > .card','#page-content > .panel','#page-content .card','#page-content .panel','#page-content .stat-card','#page-content .metric-card','#page-content .report-card','#page-content > div > section','#page-content .soft-card','#page-content .task-card','#page-content .history-record','#page-content .wp-entry-context','#page-content .wp-journal-work','#page-content .wp-journal-supplement','#page-content .wp-entry-save','#page-content .wp-brief-editor > *','#page-content .wp-brief-editor .section-head','#page-content .wp-brief-editor [data-brief-task]','#page-content .preview-dispatch-history > *','#page-content .role-workspace > *','#preview-role-panel .role-workspace > *','#preview-role-panel .role-audit-row','.workspace .panel','.workspace .metric-card','.workspace .stat-card','.workspace .library-group:not([hidden]) [data-library-id]','.workspace .demand-main > *','.workspace .demand-side > *','#page-content h1','#page-content h2','#page-content h3','.workspace h1','.workspace h2','.workspace h3'].join(',');
 const seen=new WeakSet(),pending=new Set(),running=new Map(),groupOrders=new WeakMap();
 const directions=[['-22px 0','1'],['0 19px','1'],['22px 0','1'],['0 -13px','.988']];
 let observer=null,mutations=null,queued=0,sequence=0,suspended=false;
 const excluded=el=>el.closest('[hidden],[inert],.wp-dispatch-capture-mode,[data-wp-motion-off],dialog,[role=dialog],.wp-preview-sliding,#nav,.rail,.sidebar,.topbar,[draggable=true]')||el.closest('details:not([open])')&&!el.matches('details,summary');
 function stop(el){const a=running.get(el);if(a){a.cancel();running.delete(el);}el.dataset.wpMotionState='revealed';}
 function stopAll(){for(const el of running.keys())stop(el);}
 function reveal(el){
  observer?.unobserve(el);pending.delete(el);seen.add(el);el.dataset.wpMotionState='revealed';
  if(suspended||reduced.matches||excluded(el)||doc.querySelector('.wp-dispatch-capture-mode')||el.contains(doc.activeElement)||typeof el.animate!=='function')return;
  const heading=/^H[123]$/.test(el.tagName),i=Number(el.dataset.wpMotionOrder)||0,d=directions[i%4];
  const a=el.animate([{opacity:heading ? .35 : .16,translate:heading?'0 7px':d[0],scale:heading?'1':d[1]},{opacity:1,translate:'0 0',scale:'1'}],{duration:heading?410:570,delay:Math.min(i%4*32,96),easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
  running.set(el,a);a.onfinish=a.oncancel=()=>{if(running.get(el)===a)running.delete(el);};
 }
 function scan(){
  queued=0;if(suspended)return;
  for(const el of pending){if(!el.isConnected){observer?.unobserve(el);pending.delete(el);}}
  for(const el of running.keys()){if(!el.isConnected||excluded(el))stop(el);}
  for(const el of doc.querySelectorAll(selector)){
   if(seen.has(el)||pending.has(el)||excluded(el)||!el.getClientRects().length)continue;
   if(el.matches('input,select,textarea,button,table,tbody,tr,iframe,svg')||el.closest('table,svg'))continue;
   const parent=el.parentElement,heading=/^H[123]$/.test(el.tagName);let order=sequence++;if(parent&&!heading){order=groupOrders.get(parent)||0;groupOrders.set(parent,order+1);}el.dataset.wpMotionOrder=String(order);
   if(reduced.matches||!observer){seen.add(el);el.dataset.wpMotionState='revealed';continue;}
   el.dataset.wpMotionState='pending';pending.add(el);observer.observe(el);
  }
 }
 function schedule(){if(!queued&&!suspended)queued=win.requestAnimationFrame(scan);}
 function start(){
  suspended=false;
  if('IntersectionObserver' in win)observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting&&e.intersectionRatio>0)reveal(e.target);},{threshold:[0,.01]});
  mutations=new MutationObserver(schedule);mutations.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']});schedule();
 }
 function pause(){suspended=true;stopAll();observer?.disconnect();mutations?.disconnect();observer=null;mutations=null;if(queued)win.cancelAnimationFrame(queued);queued=0;for(const el of pending){el.dataset.wpMotionState='revealed';}pending.clear();}
 reduced.addEventListener('change',()=>{stopAll();if(reduced.matches){for(const el of [...pending])reveal(el);}else schedule();});
 doc.addEventListener('focusin',e=>{for(const el of running.keys())if(el.contains(e.target))stop(el);for(const el of [...pending])if(el.contains(e.target))reveal(el);});
 doc.addEventListener('pointerdown',e=>{for(const el of running.keys())if(el.contains(e.target))stop(el);},true);
 doc.addEventListener('click',e=>{if(e.target.closest?.('[data-action*="capture"],[data-action*="screenshot"]'))stopAll();},true);
 win.addEventListener('beforeprint',stopAll);
 win.addEventListener('pagehide',pause);
 win.addEventListener('pageshow',e=>{if(e.persisted)start();});
 start();
}
