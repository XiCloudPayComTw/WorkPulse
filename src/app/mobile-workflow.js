/** Mobile controls delegate to existing form events; never save or mutate independently. */
import {isMobileViewport} from './person.js';
let wpMobileCleanup=null,wpFocusTimer=null;
let wpSheet=null,wpSheetOrigin=null,wpViewportMax=0,wpViewportWidth=0,wpDockObserver=null,wpObservedDock=null,wpObservedNav=null;
export function fieldBottomSpace(navHeight,dockHeight,gap=16){return Math.ceil(Math.max(0,Number(navHeight)||0)+Math.max(0,Number(dockHeight)||0)+Math.max(0,Number(gap)||0));}
function wpMeasureBottom(){
 const root=document.documentElement,nav=document.querySelector('.mobile-nav'),dock=document.querySelector('#wp-mobile-dock');
 if(!root?.style||document.visibilityState==='hidden'||!isMobileViewport()||root.classList.contains('wp-keyboard-open'))return;
 const n=nav?.getBoundingClientRect().height||0,d=dock?.hidden?0:dock?.getBoundingClientRect().height||0;
 if(n<=0)return;
 root.style.setProperty('--wp-nav-height',Math.ceil(n)+'px');root.style.setProperty('--wp-bottom-space',fieldBottomSpace(n,d)+'px');root.style.setProperty('--wp-toast-offset',fieldBottomSpace(n,d,8)+'px');
}
export function releaseMobileView(){
 clearTimeout(wpFocusTimer);wpFocusTimer=null;
 wpDockObserver?.disconnect();wpDockObserver=null;wpObservedDock=null;wpObservedNav=null;closeMobileSheet(false);
 document.documentElement?.classList?.remove('wp-has-dock','wp-keyboard-open');
}
function wpObserveBottom(dock,nav){
 if(typeof ResizeObserver==='undefined')return;
 if(document.visibilityState==='hidden'||!isMobileViewport()){wpDockObserver?.disconnect();wpDockObserver=null;wpObservedDock=null;wpObservedNav=null;return;}
 if(wpObservedDock===dock&&wpObservedNav===nav)return;
 wpDockObserver?.disconnect();wpObservedDock=dock;wpObservedNav=nav;wpDockObserver=new ResizeObserver(wpMeasureBottom);
 if(dock)wpDockObserver.observe(dock);if(nav)wpDockObserver.observe(nav);
}
export function sheetMatches(label,query){return String(label||'').normalize('NFKC').toLocaleLowerCase().includes(String(query||'').normalize('NFKC').trim().toLocaleLowerCase());}
export function keyboardObscures(height,visible,focused){return Boolean(focused&&height-visible>140);}
export function closeMobileSheet(restore=true){
 const dialog=wpSheet,origin=wpSheetOrigin;wpSheet=null;wpSheetOrigin=null;
 if(dialog){if(dialog.open)dialog.close();dialog.remove();}
 if(origin){origin.setAttribute('aria-expanded','false');if(restore&&origin.isConnected)origin.focus({preventScroll:true});}
}
export function openMobileSheet(origin,title,items,onChoose){
 if(!isMobileViewport()||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return false;
 closeMobileSheet(false);
 const dialog=document.createElement('dialog');dialog.className='wp-bottom-sheet';dialog.setAttribute('aria-label',title);
 const heading=document.createElement('div');heading.className='wp-sheet-heading';
 const label=document.createElement('h2');label.textContent=title;heading.append(label);
 const close=document.createElement('button');close.type='button';close.className='soft-button';close.textContent='關閉';close.addEventListener('click',()=>closeMobileSheet());heading.append(close);dialog.append(heading);
 const list=document.createElement('div');list.className='wp-sheet-list';
 for(const item of items){
  const button=document.createElement('button');button.type='button';button.className='wp-sheet-option';button.textContent=item.label;button.dataset.sheetValue=item.value;button.setAttribute('aria-pressed',String(!!item.selected));button.disabled=!!item.disabled;
  button.addEventListener('click',()=>{closeMobileSheet();onChoose(item.value);});list.append(button);
 }
 const search=document.createElement('input');search.type='search';search.className='input wp-sheet-search';search.placeholder='搜尋選項…';search.setAttribute('aria-label','搜尋'+title);search.autocomplete='off';
 const count=document.createElement('p');count.className='wp-sheet-count';count.setAttribute('role','status');count.textContent=items.length+' 個選項';
 const empty=document.createElement('p');empty.className='wp-sheet-empty';empty.textContent='沒有符合的選項';empty.hidden=true;
 search.addEventListener('input',()=>{let n=0;for(const option of list.querySelectorAll('button')){const matched=sheetMatches(option.textContent,search.value);option.hidden=!matched;if(matched)n++;}count.textContent=n+' 個選項';empty.hidden=n!==0;});
 dialog.append(search,count,list,empty);document.body.append(dialog);wpSheet=dialog;wpSheetOrigin=origin;origin.setAttribute('aria-expanded','true');
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeMobileSheet();});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientY<rect.top||e.clientY>rect.bottom||e.clientX<rect.left||e.clientX>rect.right)closeMobileSheet();}});
 try{dialog.showModal();(list.querySelector('[aria-pressed="true"]:not(:disabled)')||close).focus({preventScroll:true});}
 catch{closeMobileSheet(false);return false;}
 return true;
}
export function enhanceMobileSelects(){
 if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
 const selector='select[data-identity="employeeId"],select[data-field="category"],select[data-field="project"],select[data-filter],select[data-att-person],select[data-att-field="dayType"],select[data-att-field="leaveType"],select[data-field="status"]';
 for(const select of document.querySelectorAll(selector)){
  if(select.dataset.sheetEnhanced||select.closest('[data-react-attendance=true]')||select.closest('[data-react-journal=true]')||select.closest('[data-react-admin-editor=true]')||select.closest('[data-react-report-filters=true]'))continue;
  select.dataset.sheetEnhanced='1';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='input wp-sheet-trigger';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
  const title=select.closest('label')?.querySelector('.field-label')?.textContent?.trim()||select.closest('label')?.textContent?.trim()||'選擇';
  const update=()=>{trigger.textContent=select.selectedOptions[0]?.textContent||'請選擇';trigger.disabled=select.disabled;trigger.setAttribute('aria-label',title+'：'+trigger.textContent);};
  update();select.after(trigger);
  trigger.addEventListener('click',()=>{
   if(select.disabled)return;
   const opened=openMobileSheet(trigger,title,[...select.options].map(o=>({value:o.value,label:o.textContent,selected:o.selected,disabled:o.disabled})),value=>{
    if(!select.isConnected||select.disabled||select.value===value)return;
    select.value=value;select.dispatchEvent(new Event('input',{bubbles:true}));
    if(select.isConnected)select.dispatchEvent(new Event('change',{bubbles:true}));
    if(select.isConnected)update();
   });
   if(!opened){delete select.dataset.sheetEnhanced;trigger.remove();select.focus();}
  });
  select.addEventListener('change',update);
 }
}
export function syncMobileDock(){
 const dock=document.querySelector('#wp-mobile-dock');if(!dock){releaseMobileView();return;}
 const nav=document.querySelector('.mobile-nav');
 const navHeight=nav?.getBoundingClientRect?.().height||0;if(navHeight>0&&document.documentElement?.style)document.documentElement.style.setProperty('--wp-nav-height',navHeight+'px');
 const entry=document.querySelector('.entry-actions [data-action="save-journal"]'),attendance=document.querySelector('.att-page [data-action="attendance-save"]'),source=document.querySelector('.wp-daily-page')?null:entry||attendance;
 dock.hidden=!source;
 if(document.documentElement?.classList)document.documentElement.classList.toggle('wp-has-dock',!!source);
 wpObserveBottom(dock,nav);
 if(!source){wpMeasureBottom();return;}
 const save=dock.querySelector('[data-dock="save"]'),add=dock.querySelector('[data-dock="add"]'),status=dock.querySelector('[data-dock-status]');
 save.disabled=source.disabled;if(save.textContent!==source.textContent.trim())save.textContent=source.textContent.trim();add.hidden=!entry;add.disabled=source.disabled;
 const draft=entry?document.querySelector('#draft-save-status')?.textContent:document.querySelector('.att-page [data-att-dock-status]')?.textContent;
 const label=draft||(!entry?'出勤紀錄 · 儲存後才正式提交':'草稿與正式儲存狀態');if(status.textContent!==label)status.textContent=label;
 wpMeasureBottom();
}
export function mobileDockMarkup(){
 return '<div id="wp-mobile-dock" class="wp-mobile-dock" hidden><span data-dock-status role="status" aria-live="polite"></span><div><button type="button" class="soft-button" data-dock="add">新增項目</button><button type="button" class="soft-button primary" data-dock="save">儲存</button></div></div>';
}
export function initMobileWorkflow(){
 if(wpMobileCleanup)return wpMobileCleanup;
 if(typeof document==='undefined'||!document.documentElement||!window.matchMedia)return;
 const bindings=[];
 const listen=(target,type,handler)=>{if(!target?.addEventListener)return;target.addEventListener(type,handler);bindings.push([target,type,handler]);};
 const media=window.matchMedia('(max-width:900px)');
 const refresh=()=>{
  if(document.visibilityState==='hidden')return;
  const vv=window.visualViewport,width=window.innerWidth,height=window.innerHeight,focused=document.activeElement?.matches?.('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file])');
  if(wpViewportWidth!==width){wpViewportMax=height;wpViewportWidth=width;}else if(!focused)wpViewportMax=Math.max(wpViewportMax,height);
  const visible=vv?.height??height,keyboard=media.matches&&Math.abs((vv?.scale??1)-1)<.05&&keyboardObscures(Math.max(height,wpViewportMax),visible,focused);
  document.documentElement.style.setProperty('--wp-visible-height',Math.round(visible)+'px');
  document.documentElement.classList.toggle('wp-keyboard-open',keyboard);
  if(!keyboard)syncMobileDock();
  if(!media.matches&&wpSheet)closeMobileSheet();
  if(keyboard&&document.activeElement?.getBoundingClientRect){const rect=document.activeElement.getBoundingClientRect(),bottom=(vv?.offsetTop||0)+visible;if(rect.bottom>bottom-20||rect.top<(vv?.offsetTop||0))document.activeElement.scrollIntoView({block:'center',behavior:'instant'});}
 };
 listen(window.visualViewport,'resize',refresh);listen(window.visualViewport,'scroll',refresh);
 listen(window,'resize',refresh);listen(document,'focusin',refresh);
 listen(document,'focusout',()=>{clearTimeout(wpFocusTimer);if(document.visibilityState==='hidden')return;wpFocusTimer=setTimeout(()=>{wpFocusTimer=null;refresh();},0);});
 listen(window,'hashchange',()=>{closeMobileSheet(false);refresh();});
 listen(document,'click',e=>{const button=e.target.closest?.('[data-dock]');if(!button||button.disabled)return;
  const source=button.dataset.dock==='add'?document.querySelector('.entry-grid [data-action="add-task"]'):document.querySelector('.entry-actions [data-action="save-journal"],.att-page [data-action="attendance-save"]');
  if(source&&!source.disabled)source.click();
 });
 const cleanup=()=>{
  if(wpMobileCleanup!==cleanup)return;
  wpMobileCleanup=null;
  for(const [target,type,handler] of bindings)target.removeEventListener(type,handler);
  bindings.length=0;releaseMobileView();wpViewportMax=0;wpViewportWidth=0;
 };
 wpMobileCleanup=cleanup;refresh();return cleanup;
}
export function disposeMobileWorkflow(){wpMobileCleanup?.();}
export function mobileSkeleton(label){
 return '<section class="soft-card card-pad-lg wp-read-skeleton wp-unified-loading" role="status" aria-live="polite"><p>'+String(label).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</p><div class="wp-skeleton-layout" aria-hidden="true"><span></span><span></span><span></span><span></span></div></section>';
}
