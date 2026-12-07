import { icon } from '../shared/icons.js';

/** Routes and feature visibility are defined in one place. */
export const NAV = Object.freeze([
  {id:'overview',label:'工作台',symbol:'dashboard'},
  {id:'attendance',label:'出勤表',symbol:'clock'},
  {id:'entry',label:'填寫日誌',symbol:'pen'},
  {id:'history',label:'歷史紀錄',symbol:'calendar'},
  {id:'insights',label:'統計分析',symbol:'chart'},
  {id:'settings',label:'系統設定',symbol:'settings'},
  {id:'team',label:'管理員控制台',symbol:'users'}
].map(item=>Object.freeze(item)));

export function viewFromHash(hash=''){
 const key=String(hash).replace(/^#\/?/,'');
 return NAV.some(item=>item.id===key)?key:'overview';
}
// Exactly three finite policy variants, no per-user or per-session cache.
const navigationPolicy=Object.freeze(Object.fromEntries(['local','admin','guest'].map(mode=>{
 const desktop=Object.freeze(NAV.filter(item=>(item.id!=='team'||mode==='admin')&&(!['settings','insights'].includes(item.id)||mode!=='guest')));
 const mobile=Object.freeze(desktop.filter(item=>!['settings','insights'].includes(item.id)));
 const menu=Object.freeze(desktop.filter(item=>item.id!=='insights'));
 return [mode,Object.freeze({desktop,mobile,menu})];
})));
function navigationVariant(isCloud,role){return navigationPolicy[!isCloud?'local':role==='admin'?'admin':'guest'];}
export function visibleNavigation(isCloud,role){return navigationVariant(isCloud,role).desktop;}
export function visibleMobileNavigation(isCloud,role){return navigationVariant(isCloud,role).mobile;}
// Access routes remain separate from the visible menu; legacy hashes stay valid.
export function visibleDesktopNavigation(isCloud,role){return navigationVariant(isCloud,role).menu;}
export function workspaceNavigationView(view){return view==='insights'?'overview':view;}
export function canShowWorkspaceReports(isCloud,role,mobile){return !mobile&&(!isCloud||role==='admin');}

// Only for controller-owned shell slots, never React roots or editable page content.
// Caller must invalidate if a different owner directly mutates the slot's markup.
export function createShellMarkupUpdater(){
 let previous=new WeakMap();
 function sync(host,markup){
  if(!host)return false;
  if(previous.has(host)&&previous.get(host)===markup)return false;
  host.innerHTML=markup;previous.set(host,markup);return true;
 }
 return {sync,invalidate(host){if(host)previous.delete(host);},clear(){previous=new WeakMap();}};
}
const shellMarkupUpdater=createShellMarkupUpdater();
export const syncShellMarkup=shellMarkupUpdater.sync;
export const invalidateShellMarkup=shellMarkupUpdater.invalidate;
export const clearShellMarkup=shellMarkupUpdater.clear;
export function renderNavigationButton(item,activeView,mobile=false){
 const selected=workspaceNavigationView(activeView)===item.id;
 return `<button type="button" class="nav-link ${selected?'active':''}" data-action="navigate" data-view="${item.id}" aria-current="${selected?'page':'false'}">${icon(item.symbol,mobile?18:19)}<span>${item.label}</span></button>`;
}
