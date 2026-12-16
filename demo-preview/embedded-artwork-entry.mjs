import {createSlidingSelection} from './sliding-selection.mjs';
const root=document.getElementById('app');
if(root&&document.documentElement.dataset.demoIsolated==='true'&&typeof window.google==='undefined'){
 const media=matchMedia('(min-width:901px)'),slide=createSlidingSelection(document);
 let open=false,button=null,frame=null,childResize=null,queued=false,observedHost=null,resizeQueued=false;
 const layout=new ResizeObserver(schedule);
 function schedule(){if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;sync();});}}
 function size(){
  if(!open||!frame?.isConnected||frame.hidden)return;
  const workspace=frame.contentDocument?.querySelector('.workspace');
  if(!workspace)return;
  const next=Math.max(320,Math.ceil(workspace.getBoundingClientRect().height)+2);
  if(Math.abs((parseFloat(frame.style.height)||0)-next)>1)frame.style.height=next+'px';
 }
 function queueSize(){if(!resizeQueued){resizeQueued=true;requestAnimationFrame(()=>{resizeQueued=false;size();});}}
 function observeChild(){
  childResize?.disconnect();
  const workspace=frame?.contentDocument?.querySelector('.workspace');
  if(workspace){childResize=new ResizeObserver(queueSize);childResize.observe(workspace);queueSize();}
 }
 function ensureFrame(main,host){
  if(!frame){frame=document.createElement('iframe');frame.id='wp-preview-artwork-frame';frame.title='美工管理';frame.src='./artwork-preview.html?embedded=1';frame.hidden=true;
   frame.addEventListener('load',observeChild);
  }
  if(frame.parentNode!==main)host.after(frame);
 }
 function sync(){
  const main=root.querySelector('.main'),host=main?.querySelector('.wp-top-features'),active=root.querySelector('.sidebar [data-wp-company-list] [aria-pressed="true"]');
  const eligible=!!host&&media.matches&&active?.dataset.company==='jie'&&!root.querySelector('.wp-dispatch-workspace');
  if(!eligible){open=false;button?.remove();slide(null,null);main?.classList.remove('wp-preview-artwork-open');if(frame)frame.hidden=true;return;}
  if(observedHost!==host){layout.disconnect();layout.observe(host);observedHost=host;}
  if(!button){button=document.createElement('button');button.type='button';button.className='wp-demo-artwork-entry';button.dataset.demoArtworkEntry='true';button.textContent='✦ 美工管理';button.onclick=()=>{open=true;sync();};}
  if(button.parentNode!==host)host.append(button);
  if(button.getAttribute('aria-pressed')!==String(open))button.setAttribute('aria-pressed',String(open));
  main.classList.toggle('wp-preview-artwork-open',open);
  host.classList.add('wp-preview-sliding');
  if(open){ensureFrame(main,host);frame.hidden=false;queueSize();}else if(frame)frame.hidden=true;
  const selected=open?button:host.querySelector('.nav-list [aria-current="page"],.nav-list .active');
  slide(host,selected,open?'#6433b8':'#1769d3');
 }
 root.addEventListener('click',e=>{if(e.target.closest('[data-action="navigate"],[data-action="workspace-select"]')&&open){open=false;sync();schedule();}},true);
 window.addEventListener('hashchange',()=>{open=false;schedule();});
 media.addEventListener('change',schedule);
 const observer=new MutationObserver(()=>{sync();});observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});
 window.addEventListener('pagehide',()=>{observer.disconnect();layout.disconnect();childResize?.disconnect();});
 window.addEventListener('pageshow',e=>{if(e.persisted){observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});observedHost=null;observeChild();schedule();}});
 sync();
}
