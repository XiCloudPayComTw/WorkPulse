// 公司工作區、頁面導覽與外殼更新工具。
import {COMPANY_LOGOS} from './company-logos.js';
import { icon } from '../shared/icons.js';

/** 將路由與功能可見性集中管理；畫面可見性不等於伺服器授權。 */
export const NAV = Object.freeze([
  {id:'attendance',label:'出勤表',symbol:'clock'},
  {id:'overview',label:'工作台',symbol:'dashboard'},
  {id:'entry',label:'填寫日誌',symbol:'pen'},
  {id:'history',label:'歷史紀錄',symbol:'calendar'},
  {id:'settings',label:'系統設定',symbol:'settings'},
  {id:'team',label:'管理員控制台',symbol:'users'},
  {id:'insights',label:'統計分析',symbol:'chart'}
].map(item=>Object.freeze(item)));

// 解析網址片段，無指定或未知頁面回退至出勤表。
export function viewFromHash(hash=''){
 const key=String(hash).replace(/^#\/?/,'');
 return key==='dispatch'||key==='design'||NAV.some(item=>item.id===key)?key:'attendance';
}
// 固定三種導覽政策，不建立每位使用者或工作階段的額外快取。
const navigationPolicy=Object.freeze(Object.fromEntries(['local','admin','guest'].map(mode=>{
 const desktop=Object.freeze(NAV.filter(item=>(item.id!=='team'||mode==='admin')&&(!['settings','insights'].includes(item.id)||mode!=='guest')));
 const mobile=mode==='guest'?desktop:Object.freeze(desktop.filter(item=>item.id!=='overview'));
 const menu=Object.freeze(desktop.filter(item=>item.id!=='insights'));
 return [mode,Object.freeze({desktop,mobile,menu})];
})));
// 依本機、管理員或訪客取得對應政策。
function navigationVariant(isCloud,role){return navigationPolicy[!isCloud?'local':role==='admin'?'admin':'guest'];}
export function visibleNavigation(isCloud,role){return navigationVariant(isCloud,role).desktop;}
export function visibleMobileNavigation(isCloud,role){return navigationVariant(isCloud,role).mobile;}
// 可存取路由與顯示選單分離，保留舊網址的相容性。
export function visibleDesktopNavigation(isCloud,role){return navigationVariant(isCloud,role).menu;}
export function workspaceNavigationView(view){return view==='history'?'entry':view;}
// 所有尺寸沿用相同權限及分析入口；訪客保留工作台。
export function canShowWorkspaceReports(isCloud,role,mobile){return !isCloud||role==='admin';}
// 僅調整畫面路由別名，原有路由及 RPC 授權仍適用。
export function resolveWorkspaceView(view,isCloud,role,mobile){
 return view==='overview'&&canShowWorkspaceReports(isCloud,role,mobile)?'insights':view;
}
// 顯示順序只作用於已授權的項目；日常操作 → 分析 → 管理，系統設定永遠最後。
export function orderWorkspaceNavigation(items){
 return [...items.filter(item=>!['insights','team','settings'].includes(item.id)),
  ...items.filter(item=>item.id==='insights'),...items.filter(item=>item.id==='team'),...items.filter(item=>item.id==='settings')];
}
// 預先建立有限的桌機選單，避免每次切頁重建。
const directReportMenus=Object.freeze(Object.fromEntries(['local','admin'].map(mode=>[mode,Object.freeze(orderWorkspaceNavigation([...navigationPolicy[mode].menu.filter(item=>item.id!=='overview'),NAV.find(n=>n.id==='insights')]))])));
export function desktopWorkspaceNavigation(isCloud,role,mobile){
 return canShowWorkspaceReports(isCloud,role,mobile)?directReportMenus[isCloud?'admin':'local']:visibleDesktopNavigation(isCloud,role);
}

// 僅同步控制器持有的外殼區塊，不覆寫 React 根節點或可編輯內容。
// 其他控制器若直接更改內容，必須先清除對應快取。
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
// 產生導覽按鈕及選中狀態，手機使用原有別名。
export function renderNavigationButton(item,activeView,mobile=false,directDesktop=false){
 const selected=workspaceNavigationView(activeView)===item.id;
 return `<button type="button" class="nav-link ${selected?'active':''}" data-action="navigate" data-view="${item.id}" aria-current="${selected?'page':'false'}">${icon(item.symbol,mobile?18:19)}<span>${item.label}</span></button>`;
}

// 工作區只是畫面分類，不代表公司租戶授權；點石成金目前僅擁有者或本機可預覽。
// 正式公司成員與儲存隔離尚須由後端實作。
export const COMPANY_WORKSPACES=Object.freeze([
 Object.freeze({id:'jie',label:'潔而樂',entry:'attendance'}),
 Object.freeze({id:'dian',label:'點石成金',entry:'dispatch'}),
 Object.freeze({id:'third',label:'第三家公司',entry:null})
]);
export const DISPATCH_NAV=Object.freeze([Object.freeze({id:'dispatch',label:'今日工作交代',symbol:'pen'})]);
export function workspaceForView(view){return view==='dispatch'?'dian':'jie';}
export function canPreviewCompany(isCloud,owner,role,phase){return !isCloud||owner===true&&role==='admin'&&phase==='ready';}
export function workspaceMenu(items,view){return view==='dispatch'?DISPATCH_NAV:items;}
// 公司入口須符合可預覽條件；未啟用公司沒有路由。
export function workspaceEntry(id,previewAllowed){
 const company=COMPANY_WORKSPACES.find(x=>x.id===id);
 return company?.id==='jie'?company.entry:company?.id==='dian'&&previewAllowed===true?company.entry:null;
}
// 公司選擇器使用既有圖示與禁用狀態，不新增授權。
export function renderCompanySelector(view,previewAllowed,onlyCompany=null){
 const active=workspaceForView(view);
 return COMPANY_WORKSPACES.map(company=>{
  const enabled=(!onlyCompany||company.id===onlyCompany)&&!!workspaceEntry(company.id,previewAllowed);
  return '<button type="button" class="wp-company-button'+(active===company.id?' active':'')+'" data-action="workspace-select" data-company="'+company.id+'" aria-pressed="'+(active===company.id)+'"'+(enabled?'':' disabled')+'>'+(COMPANY_LOGOS[company.id]?'<img class="wp-company-logo" src="'+COMPANY_LOGOS[company.id]+'" alt="" width="32" height="32" decoding="async">':'<span class="wp-company-logo wp-company-logo-empty" aria-hidden="true">＋</span>')+'<span>'+company.label+'</span>'+(!enabled?'<small>尚未啟用</small>':'')+'</button>';
 }).join('');
}
