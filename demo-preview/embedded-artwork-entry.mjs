import {icon} from '../src/shared/icons.js';
import {createSlidingSelection} from './sliding-selection.mjs';
const root=document.getElementById('app');
if(root&&document.documentElement.dataset.demoIsolated==='true'&&typeof window.google==='undefined'){
 const media=matchMedia('(min-width:901px)'),slide=createSlidingSelection(document);
 let open=false,adminOpen=false,button=null,adminButton=null,historyButton=null,rolePanel=document.getElementById('preview-role-panel'),frame=null,childResize=null,queued=false,observedHost=null,resizeQueued=false;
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
  if(!frame){frame=document.createElement('iframe');frame.id='wp-preview-artwork-frame';frame.title='美工管理';frame.src='./artwork-preview.html?embedded=1&v='+encodeURIComponent(document.querySelector('meta[name="wp-preview-commit"]')?.content||'');frame.hidden=true;
   frame.addEventListener('load',observeChild);
  }
  if(frame.parentNode!==main)host.after(frame);
 }
 function sync(){
  const main=root.querySelector('.main'),host=main?.querySelector('.wp-top-features'),active=root.querySelector('.sidebar [data-wp-company-list] [aria-pressed="true"]');
  const eligible=!!host&&media.matches&&active?.dataset.company==='jie'&&!root.querySelector('.wp-dispatch-workspace');
  if(!host){open=false;adminOpen=false;button?.remove();adminButton?.remove();slide(null,null);if(frame)frame.hidden=true;if(rolePanel)rolePanel.hidden=true;return;}
  if(!eligible){open=false;button?.remove();}
  if(!rolePanel)rolePanel=document.getElementById('preview-role-panel');
  const dian=active?.dataset.company==='dian',settings=main.querySelector('[data-wp-settings]'),history=!!main.querySelector('[data-preview-dispatch-history]');
  if(dian&&!main.closest('.wp-dispatch-capture-mode')){if(!historyButton){historyButton=document.createElement('button');historyButton.type='button';historyButton.className='wp-preview-admin-entry';historyButton.dataset.previewDispatchHistoryEntry='true';historyButton.textContent='歷史紀錄';historyButton.onclick=()=>{adminOpen=false;window.dispatchEvent(new CustomEvent('wp-preview-dispatch-view',{detail:'history'}));sync();};}if(historyButton.parentNode!==host)host.append(historyButton);const pressed=String(history&&!adminOpen);if(historyButton.getAttribute('aria-pressed')!==pressed)historyButton.setAttribute('aria-pressed',pressed);}else historyButton?.remove();
  main.classList.toggle('wp-preview-dispatch-history-open',dian&&history&&!adminOpen);
  if(!dian)adminOpen=false;
  if(rolePanel){
   if(dian){if(!adminButton){adminButton=document.createElement('button');adminButton.type='button';adminButton.className='wp-preview-admin-entry';adminButton.dataset.previewDianSettings='true';adminButton.textContent='系統設定';adminButton.onclick=()=>{open=false;adminOpen=true;sync();};}
    if(adminButton.parentNode!==host)host.append(adminButton);
    if(adminButton.getAttribute('aria-pressed')!==String(adminOpen))adminButton.setAttribute('aria-pressed',String(adminOpen));
   }else adminButton?.remove();
   const inSettings=!!settings&&!open;
   if(inSettings&&rolePanel.parentNode!==settings.parentNode)settings.before(rolePanel);
   if(dian&&adminOpen&&rolePanel.parentNode!==main)host.after(rolePanel);
   rolePanel.hidden=!(inSettings||dian&&adminOpen);
  }
  main.classList.toggle('wp-preview-admin-open',dian&&adminOpen);
  if(observedHost!==host){layout.disconnect();layout.observe(host);observedHost=host;}
  if(!button){button=document.createElement('button');button.type='button';button.className='wp-demo-artwork-entry';button.dataset.demoArtworkEntry='true';button.innerHTML=icon('palette',19)+'<span>美工管理</span>';button.onclick=()=>{adminOpen=false;open=true;sync();};}
  if(eligible&&button.parentNode!==host)host.append(button);
  if(button.getAttribute('aria-pressed')!==String(open))button.setAttribute('aria-pressed',String(open));
  main.classList.toggle('wp-preview-artwork-open',open);
  host.classList.add('wp-preview-sliding');
  if(open){ensureFrame(main,host);frame.hidden=false;queueSize();}else if(frame)frame.hidden=true;
  const selected=adminOpen?adminButton:dian&&history?historyButton:open?button:host.querySelector('.nav-list [aria-current="page"],.nav-list .active');
  slide(host,selected,'#1769d3');
 }
 root.addEventListener('click',e=>{if(e.target.closest('[data-action="navigate"][data-view="dispatch"]'))window.dispatchEvent(new CustomEvent('wp-preview-dispatch-view',{detail:'editor'}));if(e.target.closest('[data-action="navigate"],[data-action="workspace-select"]')&&(open||adminOpen)){open=false;adminOpen=false;sync();schedule();}},true);
 window.addEventListener('hashchange',()=>{open=false;adminOpen=false;schedule();});
 window.addEventListener('wp-preview-roles-ready',e=>{rolePanel=e.detail;sync();});
 media.addEventListener('change',schedule);
 const observer=new MutationObserver(()=>{sync();});observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});
 window.addEventListener('pagehide',()=>{observer.disconnect();layout.disconnect();childResize?.disconnect();});
 window.addEventListener('pageshow',e=>{if(e.persisted){observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','aria-pressed']});observedHost=null;observeChild();schedule();}});
 sync();
}
