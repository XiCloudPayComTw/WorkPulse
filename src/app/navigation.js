import {COMPANY_LOGOS} from './company-logos.js';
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
 return key==='dispatch'||NAV.some(item=>item.id===key)?key:'overview';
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
// Presentation aliases only; the existing route and RPC authorization still apply.
export function resolveWorkspaceView(view,isCloud,role,mobile){
 return view==='overview'&&canShowWorkspaceReports(isCloud,role,mobile)?'insights':view;
}
const directReportMenus=Object.freeze(Object.fromEntries(['local','admin'].map(mode=>[mode,Object.freeze(navigationPolicy[mode].menu.map(item=>item.id==='overview'?NAV.find(n=>n.id==='insights'):item))])));
export function desktopWorkspaceNavigation(isCloud,role,mobile){
 return canShowWorkspaceReports(isCloud,role,mobile)?directReportMenus[isCloud?'admin':'local']:visibleDesktopNavigation(isCloud,role);
}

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
export function renderNavigationButton(item,activeView,mobile=false,directDesktop=false){
 const selected=(directDesktop&&!mobile?activeView:workspaceNavigationView(activeView))===item.id;
 return `<button type="button" class="nav-link ${selected?'active':''}" data-action="navigate" data-view="${item.id}" aria-current="${selected?'page':'false'}">${icon(item.symbol,mobile?18:19)}<span>${item.label}</span></button>`;
}

// A presentation workspace is not a tenant permission. Only owner/local may preview
// the second company until server-side membership and storage are implemented.
export const COMPANY_WORKSPACES=Object.freeze([
 Object.freeze({id:'jie',label:'潔而樂',entry:'overview'}),
 Object.freeze({id:'dian',label:'點石成金',entry:'dispatch'}),
 Object.freeze({id:'third',label:'第三家公司',entry:null})
]);
export const DISPATCH_NAV=Object.freeze([Object.freeze({id:'dispatch',label:'今日工作交代',symbol:'pen'})]);
export function workspaceForView(view){return view==='dispatch'?'dian':'jie';}
export function canPreviewCompany(isCloud,owner,role,phase){return !isCloud||owner===true&&role==='admin'&&phase==='ready';}
export function workspaceMenu(items,view){return view==='dispatch'?DISPATCH_NAV:items;}
export function workspaceEntry(id,previewAllowed){
 const company=COMPANY_WORKSPACES.find(x=>x.id===id);
 return company?.id==='jie'?company.entry:company?.id==='dian'&&previewAllowed===true?company.entry:null;
}
export function renderCompanySelector(view,previewAllowed){
 const active=workspaceForView(view);
 return COMPANY_WORKSPACES.map(company=>{
  const enabled=!!workspaceEntry(company.id,previewAllowed);
  return '<button type="button" class="wp-company-button'+(active===company.id?' active':'')+'" data-action="workspace-select" data-company="'+company.id+'" aria-pressed="'+(active===company.id)+'"'+(enabled?'':' disabled')+'>'+(COMPANY_LOGOS[company.id]?'<img class="wp-company-logo" src="'+COMPANY_LOGOS[company.id]+'" alt="" width="32" height="32" decoding="async">':'<span class="wp-company-logo wp-company-logo-empty" aria-hidden="true">＋</span>')+'<span>'+company.label+'</span>'+(!enabled?'<small>尚未啟用</small>':'')+'</button>';
 }).join('');
}
