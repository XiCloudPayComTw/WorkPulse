import {journalDayCounts,duplicateJournalTasks,renderSavedDailyJournal} from '../features/journals/daily-work.js';
import {blockingOperationMarkup} from './loading.js';
import {APP_VERSION,assertAppRelease} from '../shared/release.js';
import {installViewportMotion} from './viewport-motion.js';
import {createSlidingSelection} from './sliding-selection.js';
import {DESIGN_NAV,designRouteAllowed,createDesignPage} from '../features/artwork/production-ui.js';
import {createDesignSetupPage} from '../features/artwork/setup-ui.js';
const designSetup=createDesignSetupPage();
import {historyVisibleTotals,journalStatusBadge} from '../features/journals/journal-visuals.js';
import {createDesktopMotion} from './desktop-motion.js';
import {validateDispatchMembers,validMemberEmail,dispatchIdentityMessage,renderMemberPanel} from '../features/dispatch/members.js';
import {validStoredDraft,validateBriefRecord,validateBriefHistory,briefExpectedRevision,briefIsSaved,renderBriefStorage} from '../features/dispatch/storage.js';
import {validateDispatchRoster,appendRosterPerson,renderRosterPanel} from '../features/dispatch/roster.js';
import {createDailyBrief,briefWeekday,updateDailyBrief,addBriefTask,removeBriefTask,briefValidation,renderDailyBrief} from '../features/dispatch/daily-brief.js';
import {prepareJournalSubmission} from '../features/journals/append.js';
import {confirmLeave,cancelConfirmation} from './dialog.js';
import { icon } from '../shared/icons.js';
import {createHistorySelector,historyDetailPage} from '../features/journals/history-query.js';
const selectHistoryGroups=createHistorySelector();
import {pwaMarkup,initPwa,handlePwaAction} from './pwa-ui.js';
import {migrationReviewState,renderMigrationReview,loadMigrationReview,clearMigrationReview,setMigrationReviewField,runMigrationReview,downloadMigrationReview} from '../features/admin/migration-review.js';
import {closeMobileSheet,openMobileSheet,enhanceMobileSelects,syncMobileDock,mobileDockMarkup,releaseMobileView,initMobileWorkflow,disposeMobileWorkflow,mobileSkeleton} from './mobile-workflow.js';
import {buildLocalMigrationPackage} from '../features/journals/migration-package.js';
import { STORAGE_KEY, CATEGORIES, STATUSES, readState, writeState, saveJournal, journalFor, monthStats, createOverviewSelector, csvExport, emptyState, validateState } from '../features/journals/data.js';
import { currentMonth, localISODate, shiftDate, formatDate, formatHours, esc, uid, download } from '../shared/utils.js';
import { cloudEnabled, cloudCall, setCloudCredential } from '../services/cloud.js';
import {accessRenewalDue,accessRenewalValid,validAccessScope,accessSessionValid,accessSessionPerson,validAccessGrant,accessStorage,loadAccessSession,rememberAccessSession,forgetAccessSession} from '../services/access-session.js';
import {offlineVault,offlineScopeKey,offlineDraftStorage,offlineVaultStatus,flushOfflineVault,setSharedTabStorage} from '../services/offline-vault.js';
import {fieldOnline,readFieldPending,fieldRecoveryBusy,fieldRecoveryDurable,fieldSave,retryFieldPending,removeFieldPending,resetFieldRecoveryMemory} from '../services/field-recovery.js';
import {backupCenterState,renderBackupCenter,loadBackupPlan,prepareBackupFolder,setBackupPause,startBackupBatch,continueBackupBatch,downloadBackupReport,exportBackupValues,compareBackupCopies,checkRestoreIsolation} from '../features/admin/backup-center.js';
import { accessAdminState, accessPersonReady, renderAccessAdmin, runAccessAdmin, selectAccessAdminPerson, clearAccessAdminCode, adminState, adminRows, loadAdmin, cancelAdminRead, loadAnnualUsage, confirmAnnualUsage, setAdminTab, editAdmin, updateAdminDraft, resetAdminEditor, renderTeam, saveAdmin, maintenanceState, renderMaintenance, loadMaintenance, deploymentCheckState, renderDeploymentCheck, loadDeploymentCheck, integrityState, renderMonthIntegrity, loadMonthIntegrity, downloadMonthIntegrity, backupMaintenance, previewMaintenanceRecovery, downloadMaintenanceRecovery } from '../features/admin/admin.js';
import {renameLocalEmployee,renameLocalProject} from '../features/admin/rename.js';
import {createJournalHtml} from "../features/reports/journal-html.js";
import { buildReport, createReportSelector, initialMonthlyReport, reportCsv, reportSheets } from '../features/reports/reports.js';
import { buildXlsx } from '../shared/xlsx.js';
import { renderReportWorkspace } from '../features/reports/report-ui.js';
import { readQuickDraft, saveQuickDraft, clearQuickDraft, listQuickDrafts, countExpiredQuickDrafts, pruneExpiredQuickDrafts, readTemplates, addTemplate, removeTemplate, renameTemplatesProject,renameTemplatesCategory, newTaskFromTemplate, recentPriorJournal } from '../features/journals/quick-entry.js';
import {attendanceState,loadAttendance,attendanceSelectDate,updateAttendance,submitAttendance,updateAttendanceConfig,saveAttendanceConfig,invalidateAttendanceRead,reuseAttendanceRead} from '../features/attendance/attendance-state.js';
import {renderAttendance,mountAttendanceEditor} from '../features/attendance/attendance-ui.js';
import {payrollClose} from '../features/payroll/payroll-ui.js';
import {shouldLoadAttendance,activateAttendance} from './attendance-lifecycle.js';
import {viewFromHash,visibleNavigation,visibleMobileNavigation,desktopWorkspaceNavigation,orderWorkspaceNavigation,workspaceNavigationView,resolveWorkspaceView,renderNavigationButton,syncShellMarkup,invalidateShellMarkup,clearShellMarkup,DISPATCH_NAV,workspaceForView,canPreviewCompany,workspaceMenu,workspaceEntry,renderCompanySelector} from './navigation.js';
import {readPreferredPerson,readSelectedPerson,writeSelectedPerson,shortPersonName,isMobileViewport} from './person.js';
import {addWorkCategory,renameLocalWorkCategory} from '../features/journals/categories.js';
import {rememberDescriptions,descriptionSuggestions} from '../features/journals/description-memory.js';
import {validateReportPeriod,applyReportPeriod} from '../features/reports/periods.js';

assertAppRelease(window.WORKPULSE_BUILD_VERSION,document.querySelector('#app'));
const selectReport=createReportSelector(),selectOverview=createOverviewSelector();
const designPage=createDesignPage();
let reportRead=null,activeRoute=null;
const highlightTimers=new Map();
function clearPageHighlights(){
 for(const [node,timer] of highlightTimers){clearTimeout(timer);node.classList.remove('wp-new-focus');}
 highlightTimers.clear();
}
function expirePageHighlight(node){
 clearTimeout(highlightTimers.get(node));
 highlightTimers.set(node,setTimeout(()=>{highlightTimers.delete(node);node.classList.remove('wp-new-focus');},1800));
}
function cancelReportRead(){
 if(!reportRead)return;
 state.report.token++;state.report.phase='idle';reportRead.abort();reportRead=null;
}
function releaseRouteResources(next){
 if(activeRoute===next)return;
 desktopMotion.clear();
 if(activeRoute==='insights'){cancelReportRead();selectReport.clear();}
 if(activeRoute==='history')selectHistoryGroups.clear();
 if(activeRoute==='overview')selectOverview.clear();
 if(activeRoute==='team'){cancelAdminRead();designSetup.reset();adminSection='people';}
 if(activeRoute==='design')designPage.reset();
 if(activeRoute==='dispatch'){dispatchCapture=false;resetDispatchRoster();resetDispatchMembers();}
 if(next==='dispatch'&&!dispatchDirty){resetDispatchStorage();dispatchDraft=createDailyBrief(localISODate());}
 activeRoute=next;
}
const root = document.querySelector('#app');
// 預覽腳本會先安裝同一個控制器；正式版只安裝一次，不疊加動畫。
let formalSlider=null;
let formalNavHost=null;
function clearFormalSelection(){
 formalSlider?.(null,null);formalNavHost?.classList.remove('wp-motion-nav');formalNavHost=null;
}
function syncFormalSelection(){
 const host=root.querySelector('.wp-top-features'),target=host?.querySelector('.nav-list [aria-current="page"]');
 if(!host||host.classList.contains('wp-preview-sliding')||!target?.getClientRects().length||document.visibilityState==='hidden'||window.matchMedia('(prefers-reduced-motion:reduce)').matches||root.querySelector('.wp-dispatch-capture-mode')){clearFormalSelection();return;}
 if(formalNavHost!==host){clearFormalSelection();formalNavHost=host;}
 formalSlider??=createSlidingSelection(document,'wp-nav-slider');
 host.classList.add('wp-motion-nav');formalSlider(host,target,target.dataset.view==='insights'?'#6240a8':'#1769d3');
}
const desktopMotion=createDesktopMotion(window,document);
const today = localISODate();
let dispatchDraft=createDailyBrief(today),dispatchCapture=false,dispatchDirty=false,dispatchError='';
let dispatchRoster={data:null,edit:null,busy:false,error:'',pending:null};
let dispatchMembers={data:null,edit:null,busy:false,error:'',message:'',pending:null};
function resetDispatchMembers(){dispatchMembers={data:null,edit:null,busy:false,error:'',message:'',pending:null};}
let dispatchStorage={saved:null,busy:false,error:'',message:'',pending:null,history:null};
function resetDispatchStorage(){dispatchStorage={saved:null,busy:false,error:'',message:'',pending:null,history:null};}
function resetDispatchRoster(){dispatchRoster={data:null,edit:null,busy:false,error:'',pending:null};}
function clearDispatch(){resetDispatchMembers();resetDispatchStorage();resetDispatchRoster();dispatchDraft=createDailyBrief(localISODate());dispatchCapture=false;dispatchDirty=false;dispatchError='';}
const isCloud = cloudEnabled();
const isUnifiedPortal=isCloud&&typeof window!=='undefined'&&window.WORKPULSE_UNIFIED_PORTAL===true;
const isPrivatePortal=isCloud&&typeof window!=='undefined'&&window.WORKPULSE_ADMIN_PORTAL===true;
let isOwnerPortal=isPrivatePortal;
const wpAccess={phase:isUnifiedPortal?'checking':'ready',mode:'',scope:'',session:null,error:'',busy:false,remembered:true,grant:null,people:[],pendingPerson:'',timer:null};
const state = {
  store:isCloud?emptyState():readState(),view:fromHash(),month:currentMonth(),
  filters:{query:'',employee:'all',status:'all'},localRename:null,selectedPersonId:'',
  expanded:new Set(),historyInitialKey:'',draft:null,dirty:false,draftRestored:false,draftStatus:'未有暫存草稿',templates:[],
  toast:null,cloud:{phase:isCloud?'loading':'local',user:null,error:'',saving:false,loadingMonth:false,monthToken:0,journalDeferred:false,projectsDeferred:false,journalError:''},saveRequestId:null,
  report:{filters:{startDate:today.slice(0,7)+'-01',endDate:today,employeeId:'all',departmentId:'all',project:'all',category:'all',status:'all'},phase:'idle',error:'',payload:null,applied:null,token:0}
};
let dailyMode='calendar',dailySection='attendance',dailyFilter='all',dailyJournalAttempt='',dailyReset=true;
const rawLocalStorage=()=>{try{return globalThis.localStorage;}catch{return null;}};
const rawTabStorage=()=>{try{return globalThis.sessionStorage;}catch{return null;}};
const wpSharedGuest=()=>wpAccess.mode==='shared-code'&&!!wpAccess.session;
const wpFixedGuest=()=>wpSharedGuest()&&wpAccess.session.token.startsWith('v2.');
const permanentStorage=()=>wpAccess.mode==='shared-code'&&wpAccess.scope?accessStorage(rawLocalStorage(),wpAccess.scope,'person'):rawLocalStorage();
const descriptionStorage=()=>wpAccess.mode==='shared-code'&&wpAccess.scope?accessStorage(rawTabStorage(),wpAccess.scope,'tab'):permanentStorage();
state.selectedPersonId=readSelectedPerson(permanentStorage(),state.store.employees);
state.filters.employee=state.selectedPersonId;
state.report.filters.employeeId=state.selectedPersonId;
state.draft=makeDraft(today,state.selectedPersonId);
const templateStorage = () => wpSharedGuest()?accessStorage(rawTabStorage(),wpAccess.scope,'tab'):isCloud?rawTabStorage():rawLocalStorage();
const draftStorage = () => isCloud?offlineDraftStorage():templateStorage();
const draftAccount = () => isCloud ? `selected:${state.draft?.employeeId||'none'}` : 'local-device';
let draftTimer = null,historyQueryTimer=null;
const historyPages=new Map();
const collapsedTasks=new Set();
function draftAge(){return isCloud&&!offlineVaultStatus().enabled?86400000:7*86400000;}
function draftDates(){return listQuickDrafts(draftStorage(),draftAccount(),draftAge(),state.selectedPersonId).sort((a,b)=>b.date.localeCompare(a.date));}
function restoreQuickDraft(exactDate='',resume=false){
  state.draftOffer=null;
  const stored=readQuickDraft(draftStorage(),draftAccount(),draftAge(),exactDate||state.draft.date,state.draft.employeeId);
  if(stored&&(!isCloud||canEditJournal(stored.employeeId)&&stored.date.startsWith(state.month))){
    if(resume){state.draft={...makeDraft(stored.date,stored.employeeId),...stored,tasks:stored.tasks.map(makeItem)};state.dirty=true;state.draftRestored=true;state.draftStatus='已還原未提交草稿';}
    else{state.draftOffer=stored;state.draftRestored=false;state.draftStatus='有未提交草稿，請先選擇恢復或捨棄';}
  } else {state.draftRestored=false;state.draftStatus='草稿自動暫存已啟用';}
  state.templates=readTemplates(templateStorage(),draftAccount());
}
function flushQuickDraft(){
  clearTimeout(draftTimer);draftTimer=null;
  if(!state.dirty)return true;
  if(state.draftOffer)return false;
  const success=saveQuickDraft(draftStorage(),draftAccount(),state.draft);
  state.draftStatus=success?(offlineVaultStatus().enabled?'草稿已送入本機暫存流程':'草稿已暫存於此瀏覽器'):'無法暫存草稿，請儘快正式儲存';
  const label=document.querySelector('#draft-save-status');if(label)label.textContent=state.draftStatus;syncMobileDock();return success;
}
function scheduleQuickDraft(){
  state.draftStatus='草稿暫存中…';
  const label=document.querySelector('#draft-save-status');if(label)label.textContent=state.draftStatus;syncMobileDock();
  clearTimeout(draftTimer);draftTimer=setTimeout(flushQuickDraft,480);
}
function markDraftDirty(){state.dirty=true;state.saveRequestId=null;state.draftRestored=false;const discard=document.querySelector('.wp-entry-save [data-action="discard-draft"]');if(discard)discard.hidden=false;scheduleQuickDraft();}
function appendReusableTasks(rows){
  if(!rows?.length)return;
  const entries=rows.map(newTaskFromTemplate);
  const tasks=state.draft.tasks;
  const empty=tasks.length===1&&!tasks[0].description?.trim()&&!tasks[0].result?.trim()&&!tasks[0].project?.trim();
  if(tasks.length-(empty?1:0)+entries.length>100){notify('同一天最多可填寫 100 項工作',true);return;}
  if(empty)tasks.splice(0,1);
  tasks.push(...entries);markDraftDirty();refreshJournalWork();notify(`已加入 ${entries.length} 項工作，進度和工時已重設`);
}
if(!isCloud)restoreQuickDraft();
function fromHash(){return viewFromHash(location.hash);}
function dispatchEmployee(){return isUnifiedPortal&&wpFixedGuest()&&state.cloud.user?.company==='dian'&&state.cloud.user.capabilities?.includes('dispatch.read');}
function dispatchCanWrite(){return !isCloud||isOwnerPortal&&state.cloud.user?.role==='admin'||dispatchEmployee()&&state.cloud.user.capabilities.includes('dispatch.write');}
function workspaceView(view){return dispatchEmployee()?'dispatch':resolveWorkspaceView(view,isCloud,state.cloud.user?.role,isMobileViewport());}
function designAllowed(){const u=state.cloud.user;return designRouteAllowed({unified:isUnifiedPortal,ready:state.cloud.phase==='ready',owner:isOwnerPortal,role:u?.role,fixed:wpFixedGuest(),company:u?.company,capabilities:u?.capabilities});}
function dailyEnabled(){const u=state.cloud.user,c=u?.capabilities;return !isCloud||!!u&&(u.role==='admin'||!Array.isArray(c)||c.includes('attendance.read.self')&&c.includes('journal.read.self'));}
function dailyActive(){return state.view==='attendance'&&dailyEnabled();}
function dailyWrite(){const c=state.cloud.user?.capabilities;return canEditJournal(state.selectedPersonId)&&(!Array.isArray(c)||state.cloud.user?.role==='admin'||c.includes('journal.write.self'));}
function activeNavigationView(){return dailyEnabled()&&['entry','history'].includes(state.view)?'attendance':workspaceNavigationView(state.view);}
function desktopNav(){let items=desktopWorkspaceNavigation(isCloud,state.cloud.user?.role,isMobileViewport()).filter(item=>item.id!=='history').map(item=>item.id==='entry'?{...item,label:'工作日誌'}:item);if(dailyEnabled())items=items.filter(item=>item.id!=='entry').map(item=>item.id==='attendance'?{...item,label:'每日工作'}:item);if(isUnifiedPortal&&isOwnerPortal&&state.cloud.user?.role==='admin')items=items.filter(item=>item.id!=='settings').map(item=>item.id==='team'?{...item,label:'系統設定',symbol:'settings'}:item);return orderWorkspaceNavigation(designAllowed()?[...items,DESIGN_NAV]:items);}
function companyPreviewAllowed(){return dispatchEmployee()&&state.cloud.phase==='ready'||canPreviewCompany(isCloud,isOwnerPortal,state.cloud.user?.role,state.cloud.phase);}
function visibleNav(){if(dispatchEmployee())return DISPATCH_NAV;const routes=visibleNavigation(isCloud,state.cloud.user?.role),items=companyPreviewAllowed()?[...routes,...DISPATCH_NAV]:routes;return designAllowed()?[...items,DESIGN_NAV]:items;}
function companySwitchBlocked(view){return workspaceForView(view)!==workspaceForView(state.view)&&(dispatchMembers.busy||dispatchStorage.busy||dispatchRoster.busy||state.dirty||adminState.dirty||attendanceState.dirty||attendanceState.scheduleDirty||attendanceState.scheduleSaving||attendanceState.saving||state.cloud.saving||state.cloud.loadingMonth||adminState.saving||offlineVaultStatus().busy);}
let sidebarCollapsed=false;
function sidebarToggleMarkup(){return '<button type="button" class="wp-sidebar-toggle" data-action="sidebar-toggle" aria-expanded="'+(!sidebarCollapsed)+'" aria-controls="wp-workspace-columns" aria-label="'+(sidebarCollapsed?'展開側欄':'收合側欄')+'">'+icon('chevronDown',18)+'<span>'+(sidebarCollapsed?'展開':'收合側欄')+'</span></button>';}
function workspaceColumnsMarkup(){return '<div id="wp-workspace-columns" class="wp-workspace-columns"><div class="wp-company-rail"><div class="sidebar-caption">WORKSPACE</div><nav class="wp-company-list" aria-label="公司工作區" data-wp-company-list>'+renderCompanySelector(state.view,companyPreviewAllowed(),dispatchEmployee()?'dian':null)+'</nav></div></div>';}
function topFeatureMarkup(nav=''){return '<div class="wp-top-features"><nav class="nav-list" aria-label="主要選單">'+nav+'</nav></div>';}
function mobileCompanyMarkup(){return '<details class="wp-mobile-company"><summary><span>公司工作區</span><strong>'+(state.view==='dispatch'?'點石成金':'潔而樂')+'</strong></summary><nav aria-label="手機公司切換" data-wp-company-list>'+renderCompanySelector(state.view,companyPreviewAllowed(),dispatchEmployee()?'dian':null)+'</nav></details>';}
function companyShellClasses(){return 'shell wp-company-shell'+(sidebarCollapsed?' wp-sidebar-collapsed':'')+(state.view==='dispatch'?' wp-dispatch-workspace'+(dispatchCapture?' wp-dispatch-capture-mode':''):'');}
function applySidebarState(){const shell=root.querySelector('.shell');if(!shell)return;shell.classList.add('wp-company-shell');shell.classList.toggle('wp-sidebar-collapsed',sidebarCollapsed);shell.classList.toggle('wp-dispatch-workspace',state.view==='dispatch');shell.classList.toggle('wp-dispatch-capture-mode',state.view==='dispatch'&&dispatchCapture);const toggle=shell.querySelector('.wp-sidebar-toggle');if(toggle){toggle.setAttribute('aria-expanded',String(!sidebarCollapsed));toggle.setAttribute('aria-label',sidebarCollapsed?'展開側欄':'收合側欄');toggle.querySelector('span').textContent=sidebarCollapsed?'展開':'收合側欄';}}
function syncCompanySelectors(){for(const host of root.querySelectorAll('[data-wp-company-list]'))syncShellMarkup(host,renderCompanySelector(state.view,companyPreviewAllowed(),dispatchEmployee()?'dian':null));const detail=root.querySelector('.wp-mobile-company');if(detail)detail.querySelector('summary strong').textContent=state.view==='dispatch'?'點石成金':'潔而樂';applySidebarState();}
function mobileNav(){return desktopNav();}
function allowedMobileView(view){return visibleNav().some(n=>n.id===view);}
function selectPersonId(id){
 if(wpFixedGuest()&&state.cloud.user?.canWriteIds?.[0]!==id)return false;
 if(!state.store.employees.some(p=>p.id===id))return false;
 state.selectedPersonId=id;
 writeSelectedPerson(permanentStorage(),id);
 // 同一分頁 F5 的持有者偏好，只作啟動提示；不保存快照或登入憑證。
 if(isUnifiedPortal&&isOwnerPortal&&state.cloud.user?.role==='admin')writeSelectedPerson(rawTabStorage(),id);
 state.filters.employee=id;
 state.report.filters.employeeId=id;state.report.phase='idle';
 cancelReportRead();selectReport.clear();state.report.payload=null;state.report.applied=null;
 return true;
}
function changeSelectedPerson(id,{fromAttendance=false,fromReportFilter=false}={}){
 if(id===state.selectedPersonId)return true;
 if(wpFixedGuest()||(isUnifiedPortal&&!isOwnerPortal))return false;
 if(offlineVaultStatus().busy||state.cloud.saving||state.cloud.loadingMonth||(isCloud&&state.cloud.phase!=='ready')||attendanceState.saving||attendanceState.scheduleSaving)return false;
 if(attendanceState.scheduleDirty&&!confirm('班表尚未儲存，確定切換人員？'))return false;
 if(!state.store.employees.some(p=>p.id===id))return false;
 if(state.dirty&&!confirm('切換人員後，未提交的工作內容會先暫存，確定切換？'))return false;
 if(!flushQuickDraft()){notify('草稿暫存失敗，請先正式儲存或捨棄目前草稿',true);return false;}selectPersonId(id);
 state.draft=makeDraft(state.draft?.date||today,id);
 state.dirty=false;state.saveRequestId=null;
 restoreQuickDraft();
 if(state.view==='attendance'&&!fromAttendance){
  const task=loadAttendance(state.store.employees,isOwnerPortal,attendanceState.month,id);
  render();void task.then(()=>dailyActive()?refreshDaily():render());
 }else {render();if(!fromReportFilter&&state.view==='insights'&&isCloud&&state.report.phase==='idle')loadCloudReport();}
 return true;
}
function makeItem(source={}) {const category=source.category||state.store.categories?.[0]||CATEGORIES[0];return {id:source.id||uid(),project:source.project||'',category,title:source.title||category,description:source.description||'',result:source.result||'',status:source.status||'doing',hours:source.hours??0};}
function makeDraft(date=today,employeeId=state.store.employees[0]?.id,fromRecord=null) {
  const record = fromRecord;
  const existing=state.store.mode==='demo'?null:journalFor(state.store,date,employeeId);
  return {date,employeeId,note:record?.note||'',tomorrow:record?.tomorrow||'',tasks:record?.tasks.length?record.tasks.map(makeItem):[makeItem()],editing:!!record,revision:record?.revision??existing?.revision??0};
}
function canEditJournal(employeeId){return !isCloud || Boolean(state.cloud.user?.canWriteIds?.includes(employeeId));}
function employeeName(id){return state.store.employees.find(e=>e.id===id)?.name || '未指定人員';}
function navButton(n,mobile=false){return renderNavigationButton(n,activeNavigationView(),mobile,!isMobileViewport());}
function renderPersonMenu(){
 const people=state.store.employees||[];
 const person=people.find(p=>p.id===state.selectedPersonId);
 if(wpFixedGuest()||(isUnifiedPortal&&!isOwnerPortal))return '<div class="wp-person-trigger" aria-label="目前人員：'+esc(person?.name||'尚未選擇')+'"><span>'+esc(person?.name||'人員')+'</span></div>';
 return `<div class="wp-person-picker">
  <button class="wp-person-trigger" type="button" data-action="person-menu"
   aria-label="目前人員：${esc(person?.name||'尚未選擇')}，點擊切換" aria-expanded="false">
   <span>${esc(person?.name||'人員')}</span>${icon('chevronDown',14)}</button>
  <div class="wp-person-menu" hidden role="group" aria-label="切換填寫人員">
   <div class="wp-person-menu-title">目前操作人員</div>
   ${people.map(p=>`<button type="button" class="wp-person-option ${p.id===state.selectedPersonId?'selected':''}"
    data-action="person-select" data-id="${esc(p.id)}" aria-pressed="${p.id===state.selectedPersonId}">
    <span class="wp-person-avatar">${esc(shortPersonName(p.name))}</span><span>${esc(p.name)}</span>
    ${p.id===state.selectedPersonId?icon('checkCircle',15):''}</button>`).join('')}
   <p class="wp-person-hint">切換後，其他頁面會同步使用此人員</p>
  </div></div>`;
}
function fieldRecoveryMarkup(){
 if(!isCloud)return '';if(state.cloud.phase!=='ready')return '<p class="small muted">需先完成雲端驗證，才能查看此帳號的離線資料。</p>';
 const all=readFieldPending(),rows=all.filter(x=>x.payload.employeeId===state.selectedPersonId),online=fieldOnline(),other=all.length-rows.length;
 return '<div class="wp-recovery-status" role="status"><strong>'+(!online?'目前離線 · 資料尚未同步':'網路可用 · 仍以雲端確認為準')+'</strong>'+
 (rows.length?' · '+rows.length+' 筆待處理':'')+(other?' <span class="wp-recovery-other">另有 '+other+' 筆其他人員待同步，切換人員後核對。</span>':'')+(!fieldRecoveryDurable()?' <span>瀏覽器暫存受限，請勿關閉頁面。</span>':'')+'</div>'+
 rows.map(x=>{const id=esc(x.payload.requestId),busy=fieldRecoveryBusy(x.payload.requestId);
 return '<div class="wp-recovery-row"><span>'+esc(x.payload.date)+' · '+(x.method==='wpSharedSaveJournal'?'工作日誌':x.payload.action==='revoke'?'撤銷出勤':'出勤')+' · '+(busy?'同步中':x.status==='conflict'?'版本衝突，請先查閱雲端':x.status==='offline'?'尚未送出':'儲存結果未確認')+'</span>'+
 '<div><button type="button" class="soft-button mini" data-action="field-download" data-id="'+id+'" '+(busy?'disabled':'')+'>保存原始請求</button> <button type="button" class="soft-button mini" data-action="field-retry" data-id="'+id+'" '+(!online||busy||x.status==='conflict'?'disabled':'')+'>重送原始請求</button> '+
 '<button type="button" class="soft-button mini" data-action="field-discard" data-id="'+id+'" '+(busy?'disabled':'')+'>移除待同步</button></div></div>';
 }).join('');
}
function offlineVaultMarkup(){
 const v=offlineVaultStatus();if(!v.scope)return '<p class="small muted">目前使用分頁暫存；關閉瀏覽器可能遺失未提交資料。持久暫存須由公司部署啟用。</p>';
 const label=v.busy?'離線資料庫處理中…':v.phase==='error'?'持久暫存異常':v.phase==='locked'?'另一分頁使用持久資料':v.enabled?v.pending?'本機持久寫入中…':'持久暫存已啟用':'持久暫存未啟用';
 const records=draftDates().map(x=>({date:x.date,kind:'journal'})).concat(Object.entries(offlineVault.snapshot()).flatMap(([key,value])=>{try{const d=JSON.parse(value),row=key.startsWith('workpulse:attendance-draft:v1:')?d:null;if(!row||row.employeeId!==state.selectedPersonId||!/^\d{4}-\d{2}-\d{2}$/.test(row.date))return [];return [{date:row.date,kind:'attendance'}];}catch{return [];}}));
 const locked=v.busy||state.cloud.saving||attendanceState.saving||readFieldPending().some(x=>fieldRecoveryBusy(x.payload.requestId));
 return '<div class="wp-vault-card"><div class="wp-vault-head"><strong>'+esc(label)+'</strong><span>僅限此裝置，非 Google Drive 備份；不會自動重送。</span></div>'+(v.failure?'<p role="alert">'+esc(v.failure)+'</p>':'')+
 '<div class="wp-vault-actions">'+(!v.enabled?'<button class="soft-button mini" data-action="vault-enable" '+(locked?'disabled':'')+'>啟用／重新連接持久暫存</button>':'')+((v.enabled||v.phase==='error'||v.phase==='locked')?'<button class="soft-button mini" data-action="vault-disable" '+(locked?'disabled':'')+'>停用並清除持久副本</button>':'')+'</div>'+
 (records.length?'<p class="small muted">目前人員的草稿（未正式提交）</p>'+records.map(x=>'<div class="wp-vault-draft"><span>'+esc(x.date)+' · '+(x.kind==='journal'?'工作日誌':'出勤')+'</span><button class="soft-button mini" data-action="vault-open-draft" data-kind="'+x.kind+'" data-date="'+esc(x.date)+'" '+(locked?'disabled':'')+'>開啟草稿</button></div>').join(''):'')+'</div>';
}
function showUrgentRecovery(){return isCloud&&(!fieldOnline()||!fieldRecoveryDurable()||readFieldPending().length>0);}
function updateFieldRecovery(){const gate=document.querySelector('#wp-access-network');if(gate)gate.textContent=fieldOnline()?'網路狀態：可用 · 仍須雲端確認':'目前離線 · 請保留頁面，恢復連線後手動重試';const panel=document.querySelector('#wp-field-recovery');if(panel){const dispatch=state.view==='dispatch';panel.hidden=dispatch||!showUrgentRecovery();syncShellMarkup(panel,dispatch?'':fieldRecoveryMarkup());}const markup=connectionLamp();for(const lamp of document.querySelectorAll('.wp-connection-lamp')){if(lamp.outerHTML===markup)continue;invalidateShellMarkup(lamp.closest('.top-actions'));lamp.outerHTML=markup;}}
let wpToastTimer=null;
function dismissToast(){clearTimeout(wpToastTimer);wpToastTimer=null;state.toast=null;const stack=document.querySelector('#toast-stack'),focused=stack?.contains(document.activeElement);stack?.replaceChildren();if(focused)focusPageContent();}
function focusPageContent(){const title=document.querySelector('.main .page-title');const target=title&&title.getClientRects().length?title:document.querySelector('.wp-field-hero h2')||document.querySelector('#page-content');target?.focus({preventScroll:true});}
const PAGE_HEADINGS={design:['美工管理','潔而樂 · 正式資料與交易'],dispatch:['今日工作交代','點石成金 · 每日工作安排'],overview:['工作台','工作入口與紀錄摘要'],attendance:['出勤表','填寫每日上下班時間與請假'],entry:['填寫工作日誌','記錄當日完成或進行中的工作，填完後儲存'],history:['歷史工作紀錄','依日期查閱與編輯工作內容'],insights:['統計分析','工作工時、完成狀態與分類趨勢'],settings:['系統設定','管理員資料與系統操作'],team:['系統設定','管理員可新增使用者並管理日誌']};
// 建置階段注入提交識別；開發服務沒有提交識別時只顯示版本。
function buildSuffix(){const id=window.WORKPULSE_BUILD_COMMIT;return typeof id==='string'&&/^[a-f0-9]{40}$/.test(id)?' · '+id.slice(0,7):'';}
function headerDateMarkup(){
 const date=localISODate(),weekday=formatDate(date).split(' · ')[1]||'';
 return '<time class="tiny-date" datetime="'+date+'">'+date.replaceAll('-','/')+(weekday?' · '+weekday:'')+'</time>';
}
function localModeMarkup(){return isCloud?'':'<span class="wp-local-mode" title="這是 GitHub Pages 測試環境，正式操作請使用 GAS 網址，勿輸入機密資料">測試環境 · 未同步</span>';}
function localToolsMarkup(){return isCloud||state.view==='dispatch'?'':'<details class="wp-local-tools"><summary>本機資料與移轉</summary><p>資料僅保存在此瀏覽器，未同步至公司 Google Drive。請勿輸入機密資料。示範紀錄會在首次正式儲存時移除。</p><button type="button" class="soft-button sm" data-action="export-migration">下載移轉封包</button></details>';}

function releasePageView(){
 desktopMotion.clearContent();
 closeMobileSheet(false);
 window.WorkPulseReact?.unmountPage();
 clearPageHighlights();
 clearTimeout(historyQueryTimer);historyQueryTimer=null;historyPages.clear();
}
// 日誌尚未讀取時不得顯示空紀錄或可送出的編輯表單。
function needsJournalSnapshot(view=state.view){return isCloud&&state.cloud.journalDeferred&&['overview','entry','history'].includes(view);}
function renderJournalDeferred(){return '<section class="soft-card card-pad-lg" role="status"><p>'+esc(state.cloud.journalError||'正在準備工作日誌…')+'</p><button class="soft-button" data-action="retry-journal-month">讀取工作日誌</button></section>';}
function renderShell(){
 if(isUnifiedPortal&&wpAccess.phase!=='ready'){renderAccessGate();return;}
 if(!window.WorkPulseReact?.mountNavigation){renderLegacyShell();return;}
 releasePageView();
 const head=dailyActive()?['每日工作','選擇日期，登記出勤與工作內容']:PAGE_HEADINGS[state.view];
 const primary=['attendance','entry','history'].includes(state.view);
 const dispatch=state.view==='dispatch';
 const desktop=workspaceMenu(desktopNav(),state.view),mobile=workspaceMenu(mobileNav(),state.view);
 const busy=state.cloud.phase==='loading'||state.cloud.loadingMonth||state.cloud.saving;
 const actions=dispatch?headerDateMarkup():localModeMarkup()+connectionLamp()+headerDateMarkup()+(primary?'':'<button class="soft-button sm wp-header-new" data-action="new-journal">'+icon('plus',15)+' 新增日誌</button>')+renderPersonMenu();
 const support=dispatch?(dispatchEmployee()?'<button class="soft-button mini" data-action="access-lock">登出</button>':''):isCloud?'<details class="wp-support-panel"><summary>帳號與裝置</summary><div class="wp-account-options"><button type="button" class="soft-button mini" data-action="refresh-cloud" '+(state.cloud.saving||state.cloud.loadingMonth?'disabled':'')+'>重新連線</button>'+pwaMarkup(true)+offlineVaultMarkup()+(wpSharedGuest()?'<button type="button" class="soft-button mini" data-action="access-lock">登出</button>':'')+'</div></details>':pwaMarkup(false);
 const waiting=state.cloud.saving||adminState.saving?blockingOperationMarkup():'';
 const page=state.cloud.phase==='loading'?renderCloudWaiting():state.cloud.phase==='error'?renderCloudError():state.cloud.loadingMonth&&!dailyActive()?mobileSkeleton('正在讀取指定月份…'):needsJournalSnapshot()?renderJournalDeferred():renderPage();
 // Reuse the authenticated shell only. Access gate always unmounts and replaces it.
 const reusable=root.querySelector('.shell[data-wp-shell="react"]');
 if(!reusable){
  window.WorkPulseReact?.unmountShell();
  root.innerHTML='<div class="shell" data-wp-shell="react"><button type="button" class="wp-skip" data-action="skip-content">跳至主要內容</button>'+
   '<aside class="sidebar" aria-label="側邊選單"><div class="brand"><div class="brand-symbol">W<small>·</small></div><div><div class="brand-title">WorkPulse</div><div class="brand-subtitle">WORK JOURNAL</div></div></div>'+
   sidebarToggleMarkup()+workspaceColumnsMarkup()+
   '<div class="sidebar-bottom"><div class="mode-card"><div class="mode-title">'+icon('database',16)+' '+(isCloud?'公司雲端資料':'本機展示版本')+'</div><p>'+(isCloud?'由公司管理者保管。':'本機展示用途；公司資料與美工請使用 GAS 正式網址。')+'</p></div><div class="sidebar-foot">WORKPULSE · '+APP_VERSION+buildSuffix()+'</div></div></aside>'+
   '<main class="main" aria-label="主要內容">'+mobileCompanyMarkup()+topFeatureMarkup()+'<header class="topbar"><div data-wp-react-header></div><div class="top-actions"></div><div data-wp-support-slot></div></header>'+
   (isCloud?'<section id="wp-field-recovery" class="wp-recovery-panel wp-urgent-recovery" aria-label="連線與待同步" hidden></section>':'')+
   '<div id="page-content" class="flash" tabindex="-1"></div>'+localToolsMarkup()+'<footer class="footer">WorkPulse · Make every day count &nbsp; / &nbsp; '+APP_VERSION+buildSuffix()+'</footer></main>'+
   '<nav class="mobile-nav" aria-label="手機導覽"></nav>'+
   '<div data-wp-wait-slot style="display:contents"></div>'+mobileDockMarkup()+'<div class="toast-stack" id="toast-stack" aria-label="操作通知"></div>'+
   '<input id="import-file" type="file" accept=".json,application/json" aria-label="匯入工作日誌 JSON 備份" /></div>';
 }
 syncCompanySelectors();
 const main=root.querySelector('.main'),header=root.querySelector('[data-wp-react-header]'),content=root.querySelector('#page-content'),mobileHost=root.querySelector('.mobile-nav');
 main.classList.toggle('wp-primary-route',primary);
 const actionsHost=root.querySelector('.top-actions');
 if(!syncShellMarkup(actionsHost,actions)){
  const menu=actionsHost.querySelector('.wp-person-menu:not([hidden])');
  if(menu){menu.hidden=true;actionsHost.querySelector('[data-action="person-menu"]')?.setAttribute('aria-expanded','false');}
 }
 const recovery=root.querySelector('#wp-field-recovery');
 if(recovery){recovery.hidden=dispatch||!showUrgentRecovery();syncShellMarkup(recovery,dispatch?'':fieldRecoveryMarkup());}
 content.setAttribute('aria-busy',String(busy));content.innerHTML=page;
 const supportHost=root.querySelector('[data-wp-support-slot]');
 if(!isCloud||dispatch){if(supportHost.previousElementSibling!==content)content.after(supportHost);}else if(supportHost.parentElement!==actionsHost.parentElement)actionsHost.after(supportHost);
 const supportOpen=!!supportHost.querySelector('.wp-support-panel[open]'),shortcutOpen=!!supportHost.querySelector('.wp-cloud-shortcut[open]');
 if(syncShellMarkup(supportHost,support)){
  if(supportOpen&&supportHost.querySelector('.wp-support-panel'))supportHost.querySelector('.wp-support-panel').open=true;
  if(shortcutOpen&&supportHost.querySelector('.wp-cloud-shortcut'))supportHost.querySelector('.wp-cloud-shortcut').open=true;
 }
 syncShellMarkup(root.querySelector('[data-wp-wait-slot]'),waiting);
 if(mobileHost.style.getPropertyValue('--nav-count')!==String(mobile.length))mobileHost.style.setProperty('--nav-count',String(mobile.length));
 window.WorkPulseReact.mountNavigation(root.querySelector('.nav-list'),mobileHost,{desktop,mobile,view:activeNavigationView(),mobileView:activeNavigationView()});
 window.WorkPulseReact.mountHeader(header,{view:state.view,title:head[0],description:head[1]});
 finishPageView();

}
function finishPageView(){
 if(state.view==='dispatch'){syncMobileDock();if(dispatchCapture){const card=document.querySelector('.wp-brief-card'),fit=document.querySelector('#wp-brief-fit');if(card&&fit&&card.getBoundingClientRect().height+16>window.innerHeight)fit.textContent='內容超出目前一個畫面，請分段截圖或使用長截圖；工作單不會截斷。';}if(state.toast)showToast(state.toast.text,state.toast.error);return;}
 if(state.view==='attendance')mountAttendanceEditor();
 if(state.view==='entry'||dailyActive())mountJournalWork();
 if(state.view==='history')mountHistoryResults();
 if(state.view==='team'){mountAdminList();mountAdminEditor();}
 if(state.view==='insights'){mountReportFilters();mountReportResults();}
 if(state.view==='overview')mountOverviewPage();
 if(state.view==='settings')mountSettingsPage();
 if(state.cloud.saving)for(const element of document.querySelectorAll('#page-content input,#page-content textarea,#page-content select,#page-content .att-page button'))element.disabled=true;
 if((state.view==='entry'||dailyActive())&&state.draftOffer)for(const element of document.querySelectorAll('.wp-journal-work input,.wp-journal-work textarea,.wp-journal-work select,.wp-journal-work button,.wp-entry-save button'))element.disabled=true;
 enhanceMobileSelects();syncMobileDock();
 if(state.toast) showToast(state.toast.text,state.toast.error);
}
function renderLegacyShell(){
 releasePageView();
 window.WorkPulseReact?.unmountShell();
 const head=dailyActive()?['每日工作','選擇日期，登記出勤與工作內容']:PAGE_HEADINGS[state.view];
 if(state.view==='dispatch'){
  root.innerHTML='<div class="'+companyShellClasses()+'"><aside class="sidebar" aria-label="側邊選單"><div class="brand"><div class="brand-symbol">W</div><div><div class="brand-title">WorkPulse</div></div></div>'+sidebarToggleMarkup()+workspaceColumnsMarkup()+'</aside><main class="main">'+mobileCompanyMarkup()+topFeatureMarkup(DISPATCH_NAV.map(n=>navButton(n)).join(''))+'<header class="topbar"><div><h1 class="page-title" tabindex="-1">今日工作交代</h1><p class="page-desc">點石成金</p></div></header><div id="page-content" tabindex="-1">'+renderPage()+'</div></main><nav class="mobile-nav" style="--nav-count:1" aria-label="手機導覽">'+DISPATCH_NAV.map(n=>navButton(n,true)).join('')+'</nav><div class="toast-stack" id="toast-stack"></div></div>';
  finishPageView();return;
 }
 root.innerHTML = `<div class="${companyShellClasses()}"><button type="button" class="wp-skip" data-action="skip-content">跳至主要內容</button>
   <aside class="sidebar" aria-label="側邊選單"><div class="brand"><div class="brand-symbol">W<small>·</small></div><div><div class="brand-title">WorkPulse</div><div class="brand-subtitle">WORK JOURNAL</div></div></div>
   ${sidebarToggleMarkup()}${workspaceColumnsMarkup()}
   <div class="sidebar-bottom"><div class="mode-card"><div class="mode-title">${icon('database',16)} ${isCloud?'公司雲端資料':'本機展示版本'}</div><p>${isCloud?'由公司管理者保管。':'本機展示用途；公司資料與美工請使用 GAS 正式網址。'}</p></div><div class="sidebar-foot">WORKPULSE · ${APP_VERSION}${buildSuffix()}</div></div></aside>
   <main class="main ${['attendance','entry','history'].includes(state.view)?'wp-primary-route':''}" aria-label="主要內容">${mobileCompanyMarkup()}${topFeatureMarkup(desktopNav().map(n=>navButton(n)).join(''))}<header class="topbar"><div data-wp-react-header><div class="eyebrow">WORKPULSE / ${esc(state.view.toUpperCase())}</div><h1 class="page-title" tabindex="-1">${head[0]}</h1><p class="page-desc">${head[1]}</p></div>
   <div class="top-actions">${localModeMarkup()}${connectionLamp()}${headerDateMarkup()}${['attendance','entry','history'].includes(state.view)?'':`<button class="soft-button sm" data-action="new-journal">${icon('plus',15)} 新增日誌</button>`}${renderPersonMenu()}</div></header>
   ${isCloud?`<section id="wp-field-recovery" class="wp-recovery-panel wp-urgent-recovery" aria-label="連線與待同步" ${showUrgentRecovery()?'':'hidden'}>${fieldRecoveryMarkup()}</section>`:''}<div id="page-content" class="flash" tabindex="-1" aria-busy="${state.cloud.phase==='loading'||state.cloud.loadingMonth||state.cloud.saving}">${state.cloud.phase==='loading'?renderCloudWaiting():state.cloud.phase==='error'?renderCloudError():state.cloud.loadingMonth&&!dailyActive()?mobileSkeleton('正在讀取指定月份…'):needsJournalSnapshot()?renderJournalDeferred():renderPage()}</div>${isCloud?`<details class="wp-support-panel"><summary>帳號與裝置</summary><button type="button" class="soft-button mini" data-action="refresh-cloud" ${state.cloud.saving||state.cloud.loadingMonth?'disabled':''}>重新連線</button>${pwaMarkup(true)}${offlineVaultMarkup()}${wpSharedGuest()?'<button type="button" class="soft-button mini" data-action="access-lock">登出</button>':''}</details>`:pwaMarkup(false)}${localToolsMarkup()}<footer class="footer">WorkPulse · Make every day count &nbsp; / &nbsp; ${APP_VERSION}${buildSuffix()}</footer></main>
   <nav class="mobile-nav" style="--nav-count:${mobileNav().length}" aria-label="手機導覽">${mobileNav().map(n=>navButton(n,true)).join('')}</nav>
   ${state.cloud.saving||adminState.saving?blockingOperationMarkup():''}${mobileDockMarkup()}<div class="toast-stack" id="toast-stack" aria-label="操作通知"></div>
   <input id="import-file" type="file" accept=".json,application/json" aria-label="匯入工作日誌 JSON 備份" />
  </div>`;
 window.WorkPulseReact?.mountHeader(root.querySelector('[data-wp-react-header]'),{view:state.view,title:head[0],description:head[1]});
 finishPageView();

}
function renderCloudWaiting(){return mobileSkeleton('正在連接工作日誌資料庫，讀取人員與本月資料…');}
function renderCloudError(){return `<section class="soft-card card-pad-lg sync-stage" role="alert"><span class="sync-dot failed"></span><h2>無法連接雲端工作日誌</h2><p>${esc(state.cloud.error)}</p><button class="soft-button" data-action="retry-cloud">${icon('arrowRight',16)} 重新驗證與載入</button><p class="xs muted">存取失敗時不會自動切換為本機資料，避免誤以為已同步。</p></section>`;}
function connectionLamp(){if(!isCloud)return '';const status=!fieldOnline()?'error':state.cloud.saving||state.cloud.loadingMonth||state.cloud.phase==='loading'?'saving':state.cloud.phase==='ready'?'ready':'error';const label=!fieldOnline()?'離線':status==='ready'?'雲端已連線（上次確認）':status==='saving'?'正在同步':'雲端連線未確認';return '<span class="wp-connection-lamp '+status+'" role="status" aria-label="'+label+'" title="'+label+'"><span class="wp-connection-dot" aria-hidden="true"></span></span>';}
// 管理分區只切換可見內容，不更動資料來源或 RPC 授權。
let adminSection='people';
function adminWorkspaceSections(){
 const sections=[['people','人員與基礎資料']];
 if(isOwnerPortal&&state.cloud.user?.role==='admin'){
  if(isUnifiedPortal)sections.push(['access','身分與權限'],['design-setup','美工服務']);
  sections.push(['backup','備份與維護']);
 }
 return sections;
}
function renderAdminWorkspace(){
 const sections=adminWorkspaceSections();
 if(!sections.some(([key])=>key===adminSection))adminSection='people';
 const panel=(key,markup)=>'<div data-wp-admin-panel="'+key+'" '+(key===adminSection?'':'hidden')+'>'+markup+'</div>';
 return '<div class="wp-admin-workspace"><div class="wp-section-tabs" role="group" aria-label="系統設定分區">'+sections.map(([key,label])=>'<button type="button" class="soft-button'+(key===adminSection?' primary':'')+'" data-action="admin-section" data-section="'+key+'" aria-pressed="'+(key===adminSection)+'">'+label+'</button>').join('')+'</div>'+
  panel('people',renderTeam(state.cloud.user))+
  (sections.some(([key])=>key==='access')?panel('access',renderAccessAdmin()):'')+
  (sections.some(([key])=>key==='design-setup')?panel('design-setup',designSetup.render()):'')+
  (sections.some(([key])=>key==='backup')?panel('backup',renderBackupCenter(state.month)+renderMaintenance()+renderMigrationReview(adminState.data?.employees||[])+'<details class="wp-advanced-maintenance"><summary>進階連線與資料檢查</summary>'+renderDeploymentCheck()+renderMonthIntegrity(state.month)+'</details>'):'')+'</div>';
}
function selectAdminSection(key){
 if(!adminWorkspaceSections().some(([id])=>id===key)||key===adminSection)return;
 // 金鑰操作未完成不能切換；離開權限區即清除一次性配對碼。
 if(accessAdminState.busy||designSetup.busy()){notify('請等待設定操作完成');return;}
 clearAccessAdminCode();adminSection=key;
 for(const panel of document.querySelectorAll('[data-wp-admin-panel]'))panel.hidden=panel.dataset.wpAdminPanel!==key;
 for(const button of document.querySelectorAll('[data-action="admin-section"]')){
  const active=button.dataset.section===key;
  button.classList.toggle('primary',active);button.setAttribute('aria-pressed',String(active));
 } if(key==='design-setup'){const refresh=()=>{const host=document.querySelector('[data-wp-admin-panel=design-setup]');if(state.view==='team'&&host)host.innerHTML=designSetup.render();};const task=designSetup.load();refresh();void task.then(refresh);}
 if(key==='access'&&!accessAdminState.busy){const refresh=()=>{const host=document.querySelector('[data-wp-admin-panel=access]');if(state.view==='team'&&host)host.innerHTML=renderAccessAdmin();};const task=runAccessAdmin({action:'status'});refresh();void task.then(refresh);}
}
function renderPage(){switch(state.view){case 'dispatch':return renderDailyBrief(dispatchDraft,{capture:dispatchCapture,error:dispatchError,roster:dispatchRoster.data,rosterPanel:isCloud&&companyPreviewAllowed()?(dispatchEmployee()?(dispatchCanWrite()?'<section class="wp-brief-roster"><button class="soft-button" data-action="brief-roster-load" '+(dispatchRoster.busy?'disabled':'')+'>讀取工作人員名單</button><p role="status">'+esc(dispatchRoster.error|| (dispatchRoster.data?'已讀取名單':'') )+'</p></section>':''):renderRosterPanel(dispatchRoster)+renderMemberPanel(dispatchMembers)):'',storagePanel:isCloud&&companyPreviewAllowed()?renderBriefStorage(dispatchStorage,dispatchDraft,dispatchDirty,{readOnly:!dispatchCanWrite()}):'',readOnly:!dispatchCanWrite(),storageBusy:dispatchStorage.busy||dispatchMembers.busy,storageEnabled:isCloud,captureSaved:isCloud?briefIsSaved(dispatchStorage.saved,dispatchDraft):null});case 'design':return designAllowed()?designPage.render({owner:isOwnerPortal&&state.cloud.user?.role==='admin'}):'';case 'attendance':return dailyActive()?renderDailyWorkspace():renderAttendance(state.store.employees,isOwnerPortal);case 'entry':return journalTabs()+renderEntry();case 'history':return journalTabs()+renderHistory();case 'insights':return renderInsights();case 'settings':return renderSettings();case 'team':return renderAdminWorkspace();default:return renderOverview();}}
function summaryTiles(stats){
 return `<div class="stats-grid section-space flash-delay">
 ${[
  ['list','本月工作項目',stats.count,'已記錄的工作項目'],
  ['clock','累計投入工時',formatHours(stats.hours),'本月登錄總時數'],
  ['checkCircle','已完成',stats.completed,`完成率 ${stats.rate}%`],
  ['calendar','紀錄天數',stats.days,'有填寫紀錄的日期']
 ].map(([i,label,value,foot])=>`<div class="soft-card stat-card"><div class="row-between"><span class="surface-label">${label}</span><span class="stat-icon">${icon(i,18)}</span></div><div class="stat-number">${value}</div><div class="stat-foot">${foot}</div></div>`).join('')}</div>`;
}
function recentGroups(limit=3){
 const groups = groupJournals(state.store.journals.filter(j=>j.date.startsWith(state.month)&&j.employeeId===state.selectedPersonId)).slice(0,limit);
 if(!groups.length) return empty('calendar','還沒有工作紀錄','新增第一筆日誌，這裡就會開始出現你的工作摘要。','開始填寫','new-journal');
 return `<div>${groups.map(g=>`<div class="record-group"><div class="record-date"><div class="row"><span class="date-icon">${icon('calendar',16)}</span><div><div style="font-size:13px;font-weight:500">${formatDate(g.date)}</div><div class="xs muted">${g.journals.length} 位人員 · ${g.journals.flatMap(j=>j.tasks).length} 個項目</div></div></div><span class="tag">${formatHours(totalHours(g.journals))}</span></div>
 ${g.journals.flatMap(j=>j.tasks).slice(0,4).map(t=>`<div class="record-line"><span class="record-bullet ${esc(t.status)}"></span><span class="record-line-title" title="${esc(t.title)}">${esc(t.title)}</span><span class="tag ${esc(t.status)}">${STATUSES[t.status]}</span></div>`).join('')}
 </div>`).join('')}</div>`;
}
function renderFieldHome(){
 const links=[
  {view:'attendance',title:'出勤表',hint:'登記上下班與請假',iconName:'clock'},
  {view:'entry',title:'填寫工作日誌',hint:'快速記錄今日工作',iconName:'pen'},
  {view:'history',title:'歷史紀錄',hint:'查閱與修改已存資料',iconName:'calendar'},
  ...(isCloud&&state.cloud.user?.role==='admin'?[{view:'team',title:'系統設定',hint:'管理人員、專案及工作類型',iconName:'users'}]:[])
 ];
 return `<section class="wp-field-home" aria-label="外勤功能首頁">
  <h2 class="wp-workspace-section-title" tabindex="-1">快速操作</h2>
  <div class="wp-field-grid">${links.map(item=>`<button class="wp-field-tile" type="button" data-action="navigate" data-view="${item.view}">
   <span class="wp-field-tile-icon">${icon(item.iconName,25)}</span>
   <span class="wp-field-tile-body"><strong>${item.title}</strong><small>${item.hint}</small></span>
   ${icon('arrowRight',18)}</button>`).join('')}</div>
 </section>`;
}
function renderOverview(){
 if(window.WorkPulseReact?.mountOverview)return '<div class="wp-react-overview-host" data-wp-overview></div>';
 if(isMobileViewport())return `${renderFieldHome()}`;
 const stats=monthStats({...state.store,journals:state.store.journals.filter(j=>j.employeeId===state.selectedPersonId)},state.month);
 return `<div class="wp-desktop-overview"><h2 class="wp-workspace-section-title">本月個人摘要 <small>${esc(state.month.replace('-','/'))}</small></h2>
 ${summaryTiles(stats)}${renderFieldHome()}<div class="two-col section-space"><section class="soft-card card-pad-lg"><div class="card-head"><div><h2 class="card-title">最近工作紀錄</h2><p class="card-sub">依日期整合當日所有工作內容</p></div><button class="soft-button ghost sm" data-action="navigate" data-view="history">查看全部 ${icon('arrowRight',15)}</button></div>${recentGroups()}</section>
 <section class="soft-card card-pad-lg"><div class="card-head"><div><h2 class="card-title">本月工作狀態</h2><p class="card-sub">工作完成概況與投入分布</p></div>${icon('target',19)}</div><div class="wp-completion-summary"><div class="wp-completion-ring" style="--completion:${stats.rate}%" role="img" aria-label="完成率 ${stats.rate}%"><span>${stats.rate}<small>%</small></span></div><div><strong>完成率</strong><p class="small muted">${stats.completed} / ${stats.count} 項工作已完成</p></div></div><div class="progress-track wp-overview-linear"><div class="progress-fill" style="width:${stats.rate}%"></div></div><div class="divider"></div><div class="row-between"><span class="small muted">已完成項目</span><span class="small">${stats.completed} 項</span></div><div class="row-between" style="margin-top:13px"><span class="small muted">未完成項目</span><span class="small">${stats.pending} 項</span></div><div class="divider"></div><div class="overline">工作分類工時・前 5 項</div>${categoryBars(stats)}</section></div></div>`;
}
function mountOverviewPage(){
 const host=document.querySelector('[data-wp-overview]');if(!host)return;
 const mobile=isMobileViewport(),model=mobile?null:selectOverview(state.store.journals,state.month,state.selectedPersonId);
 if(mobile)selectOverview.clear();
 window.WorkPulseReact?.mountOverview(host,{mobile,model,month:state.month,admin:isCloud&&state.cloud.user?.role==='admin',statuses:STATUSES});
}
function categoryBars(stats){
 if(!stats.byCategory.length) return '<p class="small muted">目前沒有可統計的工作分類。</p>';
 const max=Math.max(...stats.byCategory.map(x=>x.hours),1);
 return stats.byCategory.slice(0,5).map(x=>`<div class="bar-row"><span class="muted">${esc(x.name)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(0,x.hours/max*100)}%"></div></div><span style="text-align:right">${formatHours(x.hours)}</span></div>`).join('');
}
function journalTabs(){return '<nav class="wp-journal-tabs" aria-label="工作日誌分頁">'+(dailyEnabled()?[['attendance','每日工作'],['history','歷史紀錄']]:[['entry','填寫日誌'],['history','歷史紀錄']]).map(([id,label])=>'<button type="button" class="soft-button'+(state.view===id?' primary':'')+'" data-action="navigate" data-view="'+id+'" aria-current="'+(state.view===id?'page':'false')+'">'+label+'</button>').join('')+'</nav>';}
function dailyReady(){const a=attendanceState;return a.phase==='ready'&&a.employeeId===state.selectedPersonId&&(!isCloud||(!state.cloud.journalDeferred&&!state.cloud.loadingMonth&&!state.cloud.journalError&&state.month===a.month));}
function dailySaved(){return state.store.mode==='demo'?[]:state.store.journals;}
function dailyRecord(){return dailySaved().find(j=>j.date===attendanceState.date&&j.employeeId===state.selectedPersonId);}
function dailyDraftMatches(){return state.draft.date===attendanceState.date&&state.draft.employeeId===state.selectedPersonId;}
function renderDailyWorkspace(){
 const a=attendanceState,ready=dailyReady();
 const counts=journalDayCounts(dailySaved(),state.selectedPersonId,a.month,ready);
 const saved=ready?dailyRecord():null,canWrite=dailyWrite();
 const header='<header class="wp-daily-section-head"><div><h2>工作日誌</h2><span class="small muted">'+esc(a.date)+'</span></div><button class="soft-button mini" data-action="navigate" data-view="history">歷史紀錄／匯出</button></header>';
 let body='';
 if(!ready||!dailyDraftMatches()){
  body=state.cloud.journalError?'<p role="alert">'+esc(state.cloud.journalError)+'</p><button class="soft-button" data-action="daily-retry">重新讀取日誌</button>':mobileSkeleton('正在讀取當月工作日誌…');
 }else{
  body=state.draft.editing?'':saved?'<details class="wp-daily-saved-fold"><summary>已儲存 '+saved.tasks.length+' 項工作 <span>查看／編輯紀錄</span></summary>'+renderSavedDailyJournal(saved,STATUSES,canWrite,isCloud&&state.cloud.user?.role==='admin',state.dirty||!!state.draftOffer||state.cloud.saving||a.saving)+'</details>':'<p class="small muted wp-daily-empty-note">這一天還沒有工作日誌。</p>';
  if(canWrite){
   const d=state.draft;
   body+='<div class="wp-daily-compose"><div class="wp-daily-compose-title"><h3>'+(d.editing?'編輯當日紀錄':'新增工作內容')+'</h3>'+(d.editing?'<button class="soft-button mini" data-action="daily-cancel-edit">返回新增</button>':'')+'</div>'+
     (state.draftOffer?'<div class="wp-draft-offer" role="status"><p>本日有未提交草稿。</p><button class="soft-button primary" data-action="restore-offered-draft">恢復草稿</button> <button class="soft-button" data-action="discard-offered-draft">捨棄草稿</button></div>':'')+
     (!d.editing&&saved?'<p class="small muted">本次新增內容會追加至已儲存紀錄，不會覆蓋。</p>':'')+
     renderJournalWork()+'<div class="entry-actions wp-entry-save"><span class="small muted" id="draft-save-status" role="status">'+esc(state.draftStatus)+'</span><button class="soft-button ghost mini" data-action="discard-draft" '+(state.dirty?'':'hidden')+'>捨棄未儲存修改</button><button class="soft-button primary" data-action="save-journal" '+(state.cloud.saving||a.saving?'disabled':'')+'>'+icon('save',16)+' '+(d.editing?'儲存修改':'儲存工作日誌')+'</button></div></div>';
  }else body+='<p class="small muted">目前僅能查閱工作日誌。</p>';
 }
 return renderAttendance(state.store.employees,isOwnerPortal,{mode:dailyMode,section:dailySection,filter:dailyFilter,counts,journal:'<section class="soft-card wp-daily-journal wp-entry-main" data-wp-motion-off>'+header+body+'</section>',refresh:refreshDaily,beforeChange:guardDailyChange,busy:()=>state.cloud.saving});
}
function guardDailyChange(){if(state.cloud.saving||state.cloud.loadingMonth||attendanceState.saving)return false;return !state.dirty||requireDiscard();}
function refreshDaily(){
 if(!dailyActive())return;
 const a=attendanceState;
 if(a.phase==='ready'&&a.employeeId===state.selectedPersonId){
  if(!isCloud)state.month=a.month;
  if(dailyReady()&&(dailyReset||!dailyDraftMatches())){
   state.draft=makeDraft(a.date,state.selectedPersonId);state.dirty=false;state.saveRequestId=null;restoreQuickDraft(a.date);dailyReset=false;
  }
  if(isCloud&&!state.cloud.loadingMonth&&(state.cloud.journalDeferred||state.month!==a.month)){
   const key=a.month+'|'+a.employeeId;
   if(key!==dailyJournalAttempt){dailyJournalAttempt=key;dailyReset=false;void loadCloudMonth(a.month,a.date,a.employeeId);return;}
  }
 }
 render();
}
function renderEntry(){
 const d=state.draft;
 const existing = state.store.mode !== 'demo' && journalFor(state.store,d.date,d.employeeId);
  return `<div class="entry-grid"><div class="wp-entry-main"><section class="soft-card card-pad-lg wp-entry-context"><div class="card-head wp-entry-context-head"><h2 class="card-title wp-entry-step"><span class="wp-step-number" aria-hidden="true">1</span> 確認填寫對象</h2><span class="tag">${d.editing?'編輯紀錄':existing?'追加工作':'新增紀錄'}</span></div><div class="form-fields ${isCloud?'wp-date-only':''}">
  <label class="form-group"><span class="field-label wp-entry-date-label">工作日期 * <span class="wp-entry-weekday" id="entry-weekday" aria-live="polite">${esc(formatDate(d.date).split(" · ")[1]?.replace("週","星期")||"")}</span></span><input class="input" type="date" id="entry-date" data-identity="date" value="${esc(d.date)}" required /></label>
  ${isCloud?'':`<label class="form-group"><span class="field-label">填寫人員 *</span><select class="input" id="entry-employee" data-identity="employeeId">${state.store.employees.filter(e=>canEditJournal(e.id)).map(e=>`<option value="${esc(e.id)}" ${d.employeeId===e.id?'selected':''}>${esc(e.name)}</option>`).join('')}</select></label>`}
 </div>${state.draftOffer?`<div class="wp-draft-offer" role="status"><p>這一天有未提交草稿。請先恢復或捨棄，再繼續填寫。</p><div class="row"><button type="button" class="soft-button primary" data-action="restore-offered-draft">恢復草稿</button><button type="button" class="soft-button" data-action="discard-offered-draft">捨棄草稿</button></div></div>`:''}${!d.editing&&existing?`<p class="wp-entry-context-note">本日已有 ${existing.tasks.length} 項工作，這次儲存會追加，不會覆蓋。</p>`:''} </section>
 ${renderJournalWork()}<div class="entry-actions wp-entry-save section-space"><button class="soft-button primary" data-action="save-journal" ${state.cloud.saving?'disabled aria-busy="true"':''}>${icon('save',16)} ${state.cloud.saving?'正在儲存…':'儲存工作日誌'}</button><span class="small muted" id="draft-save-status" role="status" aria-live="polite">${esc(state.draftStatus)}</span><span class="small muted" id="wp-entry-save-note" role="status">${state.cloud.saving?'正在確認雲端儲存，請勿重複提交':'儲存本次工作項目與每日補充'}</span><button type="button" class="soft-button ghost mini" data-action="discard-draft" ${state.dirty&&!state.cloud.saving?'':'hidden'}>捨棄未儲存修改</button></div></div>
</div>`;
}
function renderJournalWork(){
 if(window.WorkPulseReact?.mountJournal)return '<section class="wp-journal-work section-space"></section>';
 const d=state.draft;
 return `<section class="wp-journal-work section-space"><div class="section-head"><div><h2 class="section-title wp-entry-step"><span class="wp-step-number" aria-hidden="true">2</span> 記錄當日工作 <span class="muted wp-work-count">(${d.tasks.length} 項)</span></h2></div><button class="soft-button sm wp-add-work" data-action="add-task">${icon('plus',15)} 新增工作</button><div class="wp-task-tools"><button type="button" class="soft-button mini" data-action="tasks-collapse">全部收合</button><button type="button" class="soft-button mini" data-action="tasks-expand">全部展開</button></div></div><div class="entry-task-list">${d.tasks.map((t,i)=>renderTask(t,i)).join('')}</div>
 <button class="soft-button" style="width:100%;margin-top:18px" data-action="add-task">${icon('plus',17)} 新增另一項工作</button>
 <details class="wp-journal-supplement"><summary class="card-head"><div><h2 class="card-title wp-entry-step"><span class="wp-step-number" aria-hidden="true">3</span> 每日補充 <span class="wp-work-count muted">選填</span></h2><p class="card-sub">整天的待追蹤事項與明日安排，可留空。</p></div>${icon('edit',18)}</summary><div class="form-fields"><label class="form-group full"><span class="field-label">當日備註</span><textarea class="input" data-draft="note" placeholder="記下需要協調、追蹤或提醒的事項…">${esc(d.note)}</textarea></label><label class="form-group full"><span class="field-label">明日計畫</span><textarea class="input" data-draft="tomorrow" placeholder="明天預計接續處理的工作…">${esc(d.tomorrow)}</textarea></label></div></details></section>`;
}
const journalReactKeys=new WeakMap();let journalReactKey=0;
function mountJournalWork(){
 if(!window.WorkPulseReact?.mountJournal)return false;
 const host=document.querySelector('.wp-journal-work');if(!host)return false;
 const d=state.draft;
 return window.WorkPulseReact.mountJournal(host,{
  tasks:d.tasks.map((t,index)=>{
   if(!journalReactKeys.has(t))journalReactKeys.set(t,++journalReactKey);
   return {...t,index,reactKey:journalReactKeys.get(t),closed:collapsedTasks.has(t.id),previewHours:formatHours(Number(t.hours)||0)};
  }),
  note:d.note,tomorrow:d.tomorrow,categories:state.store.categories||CATEGORIES,categoryCatalog:state.store.categoryCatalog,projects:state.store.projects,statuses:STATUSES,
  disabled:!!(state.draftOffer||state.cloud.saving||state.cloud.loadingMonth||dailyActive()&&attendanceState.saving),
  sheetSupported:typeof HTMLDialogElement!=='undefined'&&typeof HTMLDialogElement.prototype.showModal==='function',
  openSheet:openMobileSheet
 });
}
function refreshJournalWork(){
 desktopMotion.clearFeedback();clearPageHighlights();
 closeMobileSheet(false);
 if(!mountJournalWork()){render();return;}
 updateDraftSummary();syncMobileDock();
}
function renderTask(t,i){
 const key=`task-${i}`;
 const options=(items,value)=>[...(value&&!items.includes(value)?[value]:[]),...items].map(v=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(v||'未指定專案')}</option>`).join('');
 const closed=collapsedTasks.has(t.id),badge=journalStatusBadge(t.status,STATUSES);
 return `<article class="task-card"><div class="task-heading"><button type="button" class="wp-task-toggle" data-action="task-collapse" data-index="${i}" aria-expanded="${!closed}" aria-controls="${key}-fields"><span class="task-number-spot">${String(i+1).padStart(2,'0')}</span><span><strong data-task-category-preview="${i}">${esc(t.category||'工作內容')}</strong><small data-task-preview="${i}">${esc(t.description?.trim().slice(0,55)||'尚未填寫內容')} · ${formatHours(Number(t.hours)||0)}</small></span>${icon('chevronDown',16)}</button><div class="task-heading-actions"><span class="wp-task-state tag ${esc(badge.kind)}" data-task-state="${i}">${esc(badge.label)}</span><button class="soft-button ghost mini danger" aria-label="刪除第 ${i+1} 項工作" data-action="remove-task" data-index="${i}">${icon('trash',16)}</button></div></div>
 <div class="form-fields wp-task-fields" id="${key}-fields" ${closed?'hidden':''}><label class="form-group"><span class="field-label">工作類型 *</span><select class="input" data-task="${i}" data-field="category">${options(state.store.categories||CATEGORIES,t.category)}</select></label>
 <label class="form-group"><span class="field-label">所屬專案</span><select class="input" data-task="${i}" data-field="project"><option value="" ${!t.project?'selected':''}>未指定專案</option>${options(state.store.projects,t.project)}</select></label>
 <label class="form-group full wp-description-field"><span class="field-label">做了什麼？（執行內容）</span>
 <textarea class="input" data-task="${i}" data-field="description" maxlength="2000" autocomplete="off"
 placeholder="工作名稱、現場施工與實際執行細節都寫在這裡…">${esc(t.description)}</textarea>
 </label>
 <label class="form-group full"><span class="field-label">成果 / 交付項目</span><textarea class="input" maxlength="1000" data-task="${i}" data-field="result" placeholder="例如：完成平面配置圖初稿">${esc(t.result)}</textarea></label>
 <label class="form-group"><span class="field-label">處理狀態</span><select class="input" data-task="${i}" data-field="status">${Object.entries(STATUSES).map(([v,label])=>`<option value="${v}" ${v===t.status?'selected':''}>${label}</option>`).join('')}</select></label>
 <label class="form-group"><span class="field-label">投入工時</span><input class="input" type="number" inputmode="decimal" step="0.5" min="0" max="24" data-task="${i}" data-field="hours" value="${Number(t.hours)||0}" /></label>
 </div></article>`;
}
function updateDescriptionSuggestions(textarea,force=false){
 if(!textarea||(!force&&!isMobileViewport()))return;
 const index=Number(textarea.dataset.task);
 const target=document.querySelector('[data-description-suggestions="'+index+'"]');
 if(!target)return;
 const suggestions=descriptionSuggestions(descriptionStorage(),state.selectedPersonId,force?'':textarea.value,state.store.journals);
 target.innerHTML=suggestions.map((value,i)=>`<button type="button" class="wp-description-suggestion"
 data-action="description-use" data-index="${index}" data-suggestion="${i}" data-all="${force?'1':'0'}"
 title="${esc(value)}">${esc(value.slice(0,100))}</button>`).join('');
 if(force&&!suggestions.length)target.textContent='目前沒有可帶入的常用內容';target.hidden=!force&&!suggestions.length;
}
function updateTaskPreview(index){if(mountJournalWork())return;const task=state.draft.tasks[index],preview=document.querySelector('[data-task-preview="'+index+'"]');const category=document.querySelector('[data-task-category-preview="'+index+'"]');if(category&&task)category.textContent=task.category||'工作內容';const status=document.querySelector('[data-task-state="'+index+'"]');if(status&&task){const badge=journalStatusBadge(task.status,STATUSES);status.className='wp-task-state tag '+badge.kind;status.textContent=badge.label;}if(preview&&task)preview.textContent=(task.description?.trim().slice(0,55)||'尚未填寫內容')+' · '+formatHours(Number(task.hours)||0);}
function setTaskCollapsed(index,closed){const task=state.draft.tasks[index],button=document.querySelector('[data-action="task-collapse"][data-index="'+index+'"]'),fields=document.querySelector('#task-'+index+'-fields');if(!task||!button||!fields)return;if(closed)collapsedTasks.add(task.id);else collapsedTasks.delete(task.id);if(mountJournalWork())return;fields.hidden=closed;button.setAttribute('aria-expanded',String(!closed));}
function totalDraftHours(){return state.draft.tasks.reduce((sum,t)=>sum+(Number(t.hours)||0),0);}
function updateDraftSummary(){
}
function groupJournals(journals){
 const map=new Map();for(const j of [...journals].sort((a,b)=>b.date.localeCompare(a.date))) {if(!map.has(j.date)) map.set(j.date,[]);map.get(j.date).push(j);}
 return [...map].map(([date,journals])=>({date,journals}));
}
function totalHours(journals){return journals.flatMap(j=>j.tasks).reduce((sum,t)=>sum+(Number(t.hours)||0),0);}
function filteredGroups(){return selectHistoryGroups(state.store.journals,state.store.employees,state.month,state.filters);}
function renderHistory(){
 const groups=filteredGroups(),totals=historyVisibleTotals(groups),key=state.month+'|'+state.selectedPersonId;
 if(state.historyInitialKey!==key){state.historyInitialKey=key;state.expanded.clear();historyPages.clear();}
 return `<section class="soft-card card-pad-lg wp-history-filters" aria-label="篩選工作日誌"><div class="wp-history-filter-head"><h2 class="card-title">${icon('search',17)} 搜尋與篩選</h2><button type="button" class="soft-button sm" data-action="history-export-html">匯出工作日誌 HTML</button></div><div class="filters">
 <label class="form-group"><span class="field-label">搜尋</span><input class="input" data-filter="query" value="${esc(state.filters.query)}" placeholder="工作名稱、內容、專案…" /></label>
 <label class="form-group"><span class="field-label">月份</span><input class="input" type="month" data-month value="${esc(state.month)}" /></label>
 <label class="form-group"><span class="field-label">填寫人員</span><select class="input" data-filter="employee"><option value="all">所有人員</option>${state.store.employees.map(e=>`<option value="${esc(e.id)}" ${state.filters.employee===e.id?'selected':''}>${esc(e.name)}</option>`).join('')}</select></label>
 <label class="form-group"><span class="field-label">工作狀態</span><select id="status-filter" class="input" data-filter="status"><option value="all">全部</option>${Object.entries(STATUSES).map(([v,n])=>`<option value="${v}" ${state.filters.status===v?'selected':''}>${n}</option>`).join('')}</select></label></div></section>
 <details class="wp-history-jump-panel" ${window.innerWidth>900?'open':''}><summary>快速定位指定日期</summary><div class="wp-history-jump"><label class="form-group"><span class="field-label">快速定位日期</span><input class="input" type="date" id="history-jump-date" value="${esc(state.month+'-01')}"></label><button class="soft-button" data-action="history-jump">前往日期</button></div></details><div class="section-head section-space"><h2 class="section-title">紀錄清單</h2><div class="wp-history-matching"><span class="wp-history-matching-label">符合篩選</span><span class="tag" id="history-count" role="status" aria-live="polite">${groups.length} 個工作日</span><span class="wp-history-match-total tag" id="history-match-total" role="status">${totals.tasks} 項 · ${formatHours(totals.hours)}</span></div></div>
 <div id="history-results" class="history-list">${window.WorkPulseReact?.mountHistory?'':renderHistoryResults(groups)}</div>`;
}
function mountHistoryResults(groups=filteredGroups()){
 const host=document.querySelector('#history-results');
 if(!host||!window.WorkPulseReact?.mountHistory)return false;
 return window.WorkPulseReact.mountHistory(host,{
  groups,expanded:state.expanded,pages:historyPages,employees:state.store.employees,
  cloud:isCloud,admin:isCloud&&state.cloud.user?.role==='admin',writeIds:state.cloud.user?.canWriteIds||null,statuses:STATUSES
 });
}
function refreshHistoryResults(){
 const groups=filteredGroups(),target=document.querySelector('#history-results');
 historyPages.clear();
 for(const date of state.expanded){if(!groups.some(g=>g.date===date))state.expanded.delete(date);}
 if(target&&!mountHistoryResults(groups))target.innerHTML=renderHistoryResults(groups);
 const count=document.querySelector('#history-count');if(count)count.textContent=groups.length+' 個工作日';
 const total=document.querySelector('#history-match-total');if(total){const v=historyVisibleTotals(groups);total.textContent=v.tasks+' 項 · '+formatHours(v.hours);}
}
// Source-only and historical legacy package fallback.
function renderHistoryResults(groups=filteredGroups()){
 if(!groups.length)return empty('search','找不到符合的紀錄','可以試試其他關鍵字、日期或工作狀態。','新增工作日誌','new-journal');
 return groups.map(g=>{
 const open=state.expanded.has(g.date);
 return `<article class="soft-card history-record"><button class="accordion-heading history-head" data-action="toggle-day" data-date="${g.date}" aria-expanded="${open}" aria-controls="day-${g.date}"><div class="row"><span class="date-icon">${icon('calendar',17)}</span><div><div class="history-date-name">${formatDate(g.date)}</div><div class="small muted">${g.date.slice(0,4)} 年 · ${g.journals.length} 位人員</div></div></div><div class="history-day-summary"><span>${g.taskCount} 項工作</span><span>·</span><span>${formatHours(g.hours)}</span>${icon('chevronDown',18,'accordion-arrow')}</div></button>
 <div id="day-${g.date}" ${open?'':'hidden'}>${open?renderHistoryDetail(g):''}</div></article>`;
 }).join('');
}
function renderHistoryDetail(g,page=0){
 const p=historyDetailPage(g,page);
 const details=p.journals.map(j=>`<div class="history-detail"><div class="row-between wp-history-person"><span class="small" style="font-weight:550">${icon('users',16)} &nbsp;${esc(employeeName(j.employeeId))}</span><span class="small muted">${j.tasks.length} 項</span></div>
 ${j.tasks.map((t,i)=>`<div class="history-task"><div class="wp-history-task-body"><span class="wp-history-task-number" aria-hidden="true">${String(i+1).padStart(2,'0')}</span><div class="pill-row"><span class="tag">${esc(t.category)}</span>${t.project?`<span class="tag">${esc(t.project)}</span>`:''}</div>${t.title&&t.title!==t.category?`<h4>${esc(t.title)}</h4>`:''}${t.description?`<p>${esc(t.description)}</p>`:''}${t.result?`<p class="wp-history-result">成果：${esc(t.result)}</p>`:''}</div><div class="wp-history-task-meta" style="text-align:right"><span class="tag ${esc(journalStatusBadge(t.status,STATUSES).kind)}">${esc(journalStatusBadge(t.status,STATUSES).label)}</span><p class="xs muted">${formatHours(t.hours)}</p></div></div>`).join('')}
  ${j.note?`<p class="small muted">當日備註：${esc(j.note)}</p>`:''}${j.tomorrow?`<p class="small muted">後續計畫：${esc(j.tomorrow)}</p>`:''}
  <div class="history-foot"><span class="xs muted">最後更新：${esc((j.updatedAt||'').slice(0,10))}</span><div class="review-actions">${isCloud&&state.cloud.user?.role==='admin'?`<button class="soft-button sm danger" data-action="admin-delete-journal" data-id="${esc(j.id)}">${icon('trash',15)} 刪除此紀錄</button>`:''}${canEditJournal(j.employeeId)?`<button class="soft-button sm" data-action="edit-journal" data-id="${esc(j.id)}">${icon('edit',15)} 編輯這一天</button>`:'<span class="xs muted">僅供查閱</span>'}</div></div></div>`).join('');
 return details+(p.pages>1?`<div class="wp-history-pagination"><button type="button" class="soft-button sm" data-action="history-detail-page" data-date="${g.date}" data-page="${p.index-1}" ${p.index===0?'disabled':''}>上一頁</button><span role="status">第 ${p.start+1}–${p.end} / ${p.total} 筆 · ${p.index+1}/${p.pages} 頁</span><button type="button" class="soft-button sm" data-action="history-detail-page" data-date="${g.date}" data-page="${p.index+1}" ${p.index===p.pages-1?'disabled':''}>下一頁</button></div>`:'');
}
function setHistoryDay(date,open,page=0){
 if(historyQueryTimer){clearTimeout(historyQueryTimer);historyQueryTimer=null;refreshHistoryResults();}
 const group=filteredGroups().find(g=>g.date===date),target=document.getElementById('day-'+date);
 const button=target?.previousElementSibling;if(!group||!target||!button)return false;
 if(open){state.expanded.clear();historyPages.clear();state.expanded.add(date);historyPages.set(date,page);}else{state.expanded.delete(date);historyPages.delete(date);}
 if(mountHistoryResults())return true;
 if(open){for(const other of document.querySelectorAll('#history-results [data-action=toggle-day][aria-expanded=true]')){if(other!==button){other.setAttribute('aria-expanded','false');const panel=other.nextElementSibling;if(panel){panel.hidden=true;panel.replaceChildren();}}}target.innerHTML=renderHistoryDetail(group,page);target.hidden=false;}else{target.hidden=true;target.replaceChildren();}
 button.setAttribute('aria-expanded',String(open));return true;
}
function reportMeta(){
 const source=isCloud?state.report.payload:null;
 return {employees:source?.employees || state.store.employees.map(e=>({id:e.id,name:e.name,departmentId:''})),
  departments:source?.departments || [],projects:source?.projects || state.store.projects,
   categories:state.store.categories||CATEGORIES};
}
function reportResult(){
 if(reportDateError())return null;
 if(!isCloud)return selectReport(state.store.journals,state.store.employees,null,state.report.filters);
 if(state.cloud.user?.role!=='admin'||state.cloud.phase!=='ready'){selectReport.clear();return null;}
 if(state.report.phase!=='ready')return null;
 if(!state.report.payload||!state.report.applied||JSON.stringify(state.report.applied)!==JSON.stringify(state.report.filters))return null;
 return selectReport(state.report.payload.journals,state.report.payload.employees,state.report.payload.departments,state.report.filters);
}
function renderInsights(){
 const stale=isCloud && (!state.report.applied || JSON.stringify(state.report.applied)!==JSON.stringify(state.report.filters));
 return renderReportWorkspace({filters:state.report.filters,phase:state.report.phase,error:state.report.error,
  report:reportResult(),meta:reportMeta(),cloud:isCloud,stale,reactResults:!!window.WorkPulseReact?.mountReport,reactFilters:!!window.WorkPulseReact?.mountReportFilters});
}
function mountReportFilters(){
 const host=document.querySelector('[data-wp-report-filters]');if(!host)return;
 window.WorkPulseReact?.mountReportFilters(host,{filters:{...state.report.filters},phase:state.report.phase,meta:reportMeta(),report:reportResult(),cloud:isCloud,statuses:STATUSES,categories:CATEGORIES});
}
function mountAdminEditor(){
 const host=document.querySelector('[data-wp-admin-editor]');
 if(!host||state.cloud.user?.role!=='admin'||adminState.phase!=='ready'||!adminState.draft)return;
 window.WorkPulseReact?.mountAdminEditor(host,{draft:{...adminState.draft},saving:adminState.saving});
}
function mountReportResults(){
 const host=document.querySelector('[data-wp-report-results]');
 if(!host||!window.WorkPulseReact?.mountReport)return;
 const report=reportResult();if(!report)return;
 window.WorkPulseReact.mountReport(host,{report,filters:{...state.report.filters},statuses:STATUSES});
}
function mountAdminList(){
 const host=document.querySelector('[data-wp-admin-list]');
 if(!host||!window.WorkPulseReact?.mountAdmin||state.cloud.user?.role!=='admin'||adminState.phase!=='ready')return;
 const kind=adminState.tab;
 const rows=adminRows(kind);
 window.WorkPulseReact.mountAdmin(host,{kind,rows,saving:adminState.saving});
}
function reportDateError(){return validateReportPeriod(state.report.filters);}
async function loadCloudReport(){
 if(!isCloud||state.cloud.user?.role!=='admin'||state.cloud.phase!=='ready'||state.report.phase==='loading')return;
 const error=reportDateError();if(error){state.report.error=error;state.report.phase='error';render();return;}
 const filters={...state.report.filters};const token=++state.report.token;
 const controller=new AbortController();reportRead=controller;
 state.report.phase='loading';state.report.error='';render();
 try{
  const result=await cloudCall('wpSharedQueryReport',filters,{signal:controller.signal});
  if(token!==state.report.token)return;
  if(!Array.isArray(result?.journals)||!Array.isArray(result?.employees)||!Array.isArray(result?.departments))throw Error('報表資料格式不完整');
  state.report.payload=result;state.report.applied=filters;state.report.phase='ready';
 }catch(e){if(token!==state.report.token)return;state.report.phase='error';state.report.error=e.message||'未知錯誤';}
 finally{if(reportRead===controller)reportRead=null;if(token===state.report.token&&state.view==='insights')render();}
}
function selectReportPeriod(period){applyReportPeriod(state.report.filters,period,today);}
// 僅使用目前可見的授權快照，過期條件不沿用前次結果。
function saveJournalReport(report,span){
 if(!report?.count){notify('沒有符合條件的工作日誌',true);return;}
 download('WorkPulse-工作日誌-'+span+'.html',createJournalHtml(report,span.replace('_',' 至 '),STATUSES),'text/html;charset=utf-8');
 notify('已產生工作日誌 HTML（'+report.count+' 項）');
}
function exportReport(type){
 const error=reportDateError();if(error){notify(error,true);return;}
 const report=reportResult();if(!report){notify('請先完成目前條件的查詢，再匯出報表',true);return;}
 const span=`${state.report.filters.startDate}_${state.report.filters.endDate}`;
 if(type==='html'){saveJournalReport(report,span);return;}
 if(type==='xlsx')download(`WorkPulse-報表-${span}.xlsx`,buildXlsx(reportSheets(report,state.report.filters)),
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
 else download(`WorkPulse-明細-${span}.csv`,reportCsv(report),'text/csv;charset=utf-8');
 notify(`已產生 ${type==='xlsx'?'Excel':'CSV'} 報表（${report.count} 項）`);
}
function renderLocalNamedItem(kind,id,name){
 const editing=state.localRename?.kind===kind&&state.localRename?.id===id;
 const max=kind==='employee'?80:100;
 if(editing)return `<span class="chip local-rename-editor">
  <input class="input" data-local-rename maxlength="${max}" value="${esc(name)}" aria-label="編輯${kind==='employee'?'人員':'專案'}名稱">
  <button class="soft-button mini" data-action="local-rename-save">儲存</button>
  <button class="soft-button mini" data-action="local-rename-cancel">取消</button></span>`;
 return `<span class="chip local-named-chip"><span>${esc(name)}</span>
  <button data-action="local-rename-start" data-kind="${kind}" data-id="${esc(id)}"
   aria-label="編輯${esc(name)}名稱">${icon('edit',13)}</button>
${kind==='category'?'':`<button data-action="remove-${kind}" data-id="${esc(id)}" aria-label="移除 ${esc(name)}">${icon('x',13)}</button>`}
  </span>`;
}
function renderSettings(){
 if(window.WorkPulseReact?.mountSettings)return '<div data-wp-settings></div>';
 const categoryUI=` <section class="soft-card card-pad-lg"><div class="card-head"><div><h2 class="card-title">工作類型</h2>
  <p class="card-sub">填寫日誌的第一個欄位，可以新增或編輯類型名稱</p></div>${icon('edit',19)}</div>
  <div class="inline-add"><input class="input" id="new-category" maxlength="100"
   placeholder="新增工作類型" aria-label="新增工作類型">
   <button class="soft-button icon-only" data-action="add-category" aria-label="新增工作類型">${icon('plus',17)}</button></div>
  <div class="chip-list">${(state.store.categories||CATEGORIES).map(value=>renderLocalNamedItem('category',value,value)).join('')}</div></section>`;
 if(isCloud)return `<section class="soft-card card-pad-lg"><div class="card-head"><div><h2 class="card-title">管理者 Google Drive</h2><p class="card-sub">只有驗證通過的管理員能維護使用者與刪除日誌。</p></div></div><div class="notice">${icon('info',18)}<div>一般使用者直接選擇姓名填寫與查閱；請注意姓名選單並非登入身分驗證。</div></div><button class="soft-button primary section-space" data-action="navigate" data-view="team">${icon('users',16)} 系統設定</button></section>`;

 return `<div class="notice">${icon('shield',20)}<div><strong style="font-weight:550">資料存放與權限提醒</strong><br/>這是可操作的本機原型，所有紀錄只存在目前瀏覽器的 localStorage。人員選單不等於登入驗證，且資料尚未同步至 Google Sheets。請先使用測試資料。</div></div>
 <div class="settings-grid section-space"><section class="soft-card card-pad-lg"><div class="card-head"><div><h2 class="card-title">填寫人員</h2><p class="card-sub">管理日誌表單的人員選單</p></div>${icon('users',19)}</div><div class="inline-add"><input class="input" id="new-employee" maxlength="80" placeholder="新增人員名稱" aria-label="新增人員名稱"/><button class="soft-button icon-only" data-action="add-employee" aria-label="新增人員">${icon('plus',17)}</button></div><div class="chip-list">${state.store.employees.map(e=>renderLocalNamedItem('employee',e.id,e.name)).join('')}</div></section>
 <section class="soft-card card-pad-lg"><div class="card-head"><div><h2 class="card-title">專案清單</h2><p class="card-sub">管理表單中可選的專案</p></div>${icon('folder',19)}</div><div class="inline-add"><input class="input" id="new-project" maxlength="100" placeholder="新增專案名稱" aria-label="新增專案名稱"/><button class="soft-button icon-only" data-action="add-project" aria-label="新增專案">${icon('plus',17)}</button></div><div class="chip-list">${state.store.projects.map(p=>renderLocalNamedItem('project',p,p)).join('')}</div></section>
 ${categoryUI}</div>
 <section class="soft-card card-pad-lg section-space"><div class="card-head"><div><h2 class="card-title">資料備份與匯出</h2><p class="card-sub">所有功能皆在本機執行，不會上傳至外部伺服器</p></div>${icon('database',19)}</div><div class="row" style="flex-wrap:wrap"><button class="soft-button" data-action="export-json">${icon('download',16)} 匯出 JSON 備份</button><button class="soft-button" data-action="export-csv">${icon('download',16)} 匯出 CSV 報表</button><button class="soft-button" data-action="import-json">${icon('upload',16)} 匯入 JSON 備份</button></div><div class="divider"></div><div class="row-between" style="flex-wrap:wrap"><div><div class="small">重設本機資料</div><div class="xs muted">這會清除目前瀏覽器內的工作日誌與設定，無法復原。</div></div><button class="soft-button danger sm" data-action="reset-data">${icon('trash',15)} 清空資料</button></div></section>
 <section class="soft-card card-pad-lg section-space"><div class="card-head"><div><h2 class="card-title">下一步：Google Sheets</h2><p class="card-sub">正式多人使用需先完成伺服端權限驗證</p></div>${icon('arrowUpRight',19)}</div><p class="small muted" style="line-height:1.95">規劃使用 Google Workspace 帳號辨識員工，由受控的服務端處理資料存取、操作紀錄及編輯權限。完成前不提供可供匿名使用者直接寫入試算表的公開介面。</p></section>`;
}
function mountSettingsPage(){
 const host=document.querySelector('[data-wp-settings]');if(!host)return;
 window.WorkPulseReact?.mountSettings(host,{cloud:isCloud,employees:isCloud?[]:state.store.employees,projects:isCloud?[]:state.store.projects,categories:isCloud?[]:state.store.categories||CATEGORIES,editing:state.localRename});
}
function empty(symbol,title,body,button,action){return `<div class="empty"><div class="empty-orb">${icon(symbol,28)}</div><h3>${title}</h3><p>${body}</p><button class="soft-button sm" data-action="${action}">${icon('plus',15)} ${button}</button></div>`;}
function render(){if(state.view==='design'&&!designAllowed()&&(!isCloud||state.cloud.phase==='ready')){state.view='overview';location.hash='/overview';}if(!companyPreviewAllowed()&&(dispatchDirty||dispatchCapture||dispatchStorage.saved||dispatchStorage.busy||dispatchStorage.history||dispatchRoster.data||dispatchRoster.busy||dispatchMembers.data||dispatchMembers.busy))clearDispatch();if(state.view==='dispatch'&&!companyPreviewAllowed()){state.view='overview';if(location.hash==='#/dispatch')location.hash='/overview';}state.view=workspaceView(state.view);const next=isUnifiedPortal&&wpAccess.phase!=='ready'?null:state.view,changed=activeRoute!==next;releaseRouteResources(next);renderShell();if(changed&&next&&!document.documentElement?.dataset?.wpMotionInstalled)desktopMotion.enter(root.querySelector?.('#page-content'));}
function activateDesignPage(){
 if(state.view!=='design'||!designAllowed()||designPage.busy())return;
 const pending=designPage.refresh();render();
 void pending.then(()=>{if(state.view==='design'&&designAllowed())render();});
}
function activateAttendancePage(prepared=null){
 if(!shouldLoadAttendance({view:state.view,isCloud,cloudPhase:state.cloud.phase}))return;
 void activateAttendance({
   load:()=>!prepared&&reuseAttendanceRead(attendanceState.month,state.selectedPersonId)?true:loadAttendance(state.store.employees,isOwnerPortal,attendanceState.month,state.selectedPersonId,prepared),
   render:()=>dailyActive()?refreshDaily():render(),
   isActive:()=>shouldLoadAttendance({view:state.view,isCloud,cloudPhase:state.cloud.phase}),
   onError:error=>{attendanceState.phase='error';attendanceState.error=error?.message||'出勤表讀取失敗';}
 });
}
function activateJournalPage(){if(needsJournalSnapshot()&&!state.cloud.loadingMonth&&state.cloud.phase==='ready'){const date=state.view==='entry'?state.draft.date:null;void loadCloudMonth(date?date.slice(0,7):state.month,date,state.selectedPersonId);}}
function changeView(view){if(isUnifiedPortal&&wpAccess.phase!=='ready')return;view=workspaceView(view);if(companySwitchBlocked(view))return;if(state.view==='attendance'&&view!=='attendance'&&(attendanceState.saving||attendanceState.scheduleSaving||attendanceState.scheduleDirty))return;if(!visibleNav().some(n=>n.id===view)||!allowedMobileView(view))return;if(view==='attendance'&&state.view!==view){dailyReset=true;dailyJournalAttempt='';}state.view=view;location.hash=`/${view}`;window.scrollTo({top:0,behavior:'instant'});render();if(view==='team' && adminState.phase==='idle')refreshTeam();if(view==='attendance')activateAttendancePage();activateJournalPage();if(view==='design')activateDesignPage();if(view==='insights'&&isCloud&&state.cloud.phase==='ready'&&state.report.phase==='idle')loadCloudReport();}
async function refreshTeam(){if(!isCloud||state.cloud.user?.role!=='admin')return;if(!maintenanceState.month)maintenanceState.month=state.month;const promise=loadAdmin();render();const applied=await promise;if(applied!==false&&state.view==='team'&&state.cloud.user?.role==='admin'&&state.cloud.phase==='ready')render();}
function notify(text,error=false){clearTimeout(wpToastTimer);state.toast={text,error};showToast(text,error);if(!error)wpToastTimer=setTimeout(dismissToast,6000);}
function showToast(text,error=false){const container=document.querySelector('#toast-stack');if(!container)return;container.innerHTML=`<div class="toast ${error?'error':'wp-toast-success'}">${icon(error?'alert':'checkCircle',18)}<span class="wp-toast-text" role="${error?'alert':'status'}" aria-atomic="true">${esc(text)}</span><button type="button" class="wp-toast-close" data-action="dismiss-toast" aria-label="關閉通知">×</button></div>`;}
function saveStore(next){if(isCloud){notify('雲端版禁止使用本機儲存通道',true);return false;}try {if(state.store.mode==='demo'){next={...next,journals:next.journals.filter(j=>!String(j.id).startsWith('demo-'))};}writeState(next);state.store={...next,mode:'local'};return true;}catch(e){notify('儲存失敗：請確認瀏覽器儲存空間與隱私模式設定',true);console.error(e);return false;}}
async function requireDiscard(){if(!state.dirty)return true;if(!flushQuickDraft()){notify('草稿暫存失敗，請先正式儲存或捨棄目前草稿',true);return false;}return confirmLeave('尚有未儲存內容','目前內容已暫存，確定離開目前的填寫畫面嗎？');}
async function openRecord(record){if(state.dirty&&!await requireDiscard())return;state.saveRequestId=null;selectPersonId(record.employeeId);state.draft=makeDraft(record.date,record.employeeId,record);state.dirty=false;restoreQuickDraft(record.date);changeView('entry');}
async function openNew(){if(state.cloud.saving||state.cloud.loadingMonth||(isCloud&&state.cloud.phase!=='ready'))return;if(state.dirty&&!await requireDiscard())return;state.saveRequestId=null;const target=state.selectedPersonId;if(isCloud&&(state.cloud.journalDeferred||state.month!==today.slice(0,7))){if(companySwitchBlocked('entry'))return;if(state.cloud.journalDeferred){state.draft=makeDraft(today,target);state.dirty=false;}state.view='entry';location.hash='/entry';await loadCloudMonth(today.slice(0,7),today,target);return;}state.draft=makeDraft(today,target);state.dirty=false;restoreQuickDraft(today);changeView('entry');}
function downloadBackup(){download(`WorkPulse-backup-${today}.json`,JSON.stringify({...state.store,mode:'local'},null,2));}
function persistChanges(){if(isCloud)return false;const next={...state.store,mode:'local'};return saveStore(next);}

let cloudBootstrapSequence=0;

function renderAccessGate(){
 clearShellMarkup();
 selectReport.clear();
 cancelConfirmation();
 clearDispatch();
 designPage.reset();designSetup.reset();
 cancelAdminRead();cancelReportRead();state.report.payload=null;state.report.applied=null;state.report.phase='idle';selectOverview.clear();selectHistoryGroups.clear();releaseMobileView();
 releasePageView();
 window.WorkPulseReact?.unmountAll();
 const choose=wpAccess.phase==='choose',locked=wpAccess.phase==='locked',failure=wpAccess.phase==='error';
 if(!choose&&!locked&&!failure){root.innerHTML='<div class="shell wp-access-shell"><main class="wp-access-wait" aria-label="WorkPulse 存取驗證"><div class="wp-access-brand"><strong>WorkPulse</strong><span>公司工作區</span></div>'+mobileSkeleton('安全連線中')+'</main></div>';return;}
 const disabled=wpAccess.busy?'disabled':'';
 const pending=wpAccess.pendingPerson;
 const message=wpAccess.error?'<p class="wp-access-error" role="alert">'+esc(wpAccess.error)+'</p>':'';
 const controls=choose?'<form id="wp-access-person"><label for="wp-existing-person">選擇自己的姓名</label><select class="input" id="wp-existing-person" required '+disabled+'><option value="" '+(pending?'disabled':'')+'>請選擇人員</option>'+wpAccess.people.map(p=>'<option value="'+esc(p.id)+'" '+(pending===p.id?'selected':pending?'disabled':'')+'>'+esc(p.name)+'</option>').join('')+'</select><button class="soft-button primary" type="submit" '+disabled+'>確認姓名</button></form><p class="small muted">確認後固定使用此姓名。如選錯請聯絡管理員。</p><button type="button" class="soft-button ghost" data-action="access-reset-grant" '+disabled+'>重新驗證公司存取碼</button>':locked?'<form id="wp-access-unlock"><label for="wp-company-code">公司存取碼</label><input class="input" id="wp-company-code" type="password" maxlength="128" required autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="輸入公司提供的存取碼" '+disabled+'><button type="submit" class="soft-button primary" '+disabled+'>'+(wpAccess.busy?'驗證中…':'進入 WorkPulse')+'</button></form><p class="small muted">同一瀏覽器最多記住 30 天；到期或管理員更換存取碼時須重新驗證。共用裝置使用後請登出。</p>':failure?'<button class="soft-button primary" data-action="access-retry">重新連線</button>':'<p role="status">正在安全連接 WorkPulse…</p>';
 root.innerHTML='<div class="shell wp-access-shell"><main class="soft-card wp-access-card" aria-label="WorkPulse 存取驗證"><div class="brand-symbol">W<small>·</small></div><h1>WorkPulse</h1><h2>'+(choose?'選擇目前操作人員':locked?'輸入公司存取碼':failure?'無法連線':'安全連線中')+'</h2><p class="small muted">'+(choose?'首次使用請選擇管理員建立的本人姓名，之後不可切換。':locked?'不需要 Google 帳號，請使用公司提供的存取碼。':'請確認網路及公司部署設定。')+'</p>'+'<p id="wp-access-network" class="wp-access-network" role="status">'+(fieldOnline()?'網路狀態：可用 · 仍須雲端確認':'目前離線 · 請保留頁面，恢復連線後手動重試')+'</p>'+message+controls+((locked||failure)?'<div><button type="button" class="soft-button ghost" data-action="access-dispatch-check" '+disabled+'>點石成金 · 個人帳號檢查</button><p class="small muted" data-dispatch-identity-status role="status">僅檢查 Google 個人身分，尚未開放成員登入。</p></div>':'')+pwaMarkup(true)+'<p class="small muted">WorkPulse · '+APP_VERSION+buildSuffix()+'</p></main></div>';
}
function scheduleAccessExpiry(){
 clearTimeout(wpAccess.timer);
 if(!wpAccess.session)return;
 const remaining=wpAccess.session.expiresAt-Date.now();
 if(remaining<=0){lockSharedAccess('公司存取工作階段已到期，請重新輸入存取碼。');return;}
 wpAccess.timer=setTimeout(scheduleAccessExpiry,Math.min(remaining,2147483647));
}
function lockSharedAccess(message=''){
 accessStartSequence++;
 designPage.reset();designSetup.reset();
 clearDispatch();
 selectReport.clear();
 payrollClose();invalidateAttendanceRead();dailyReset=true;dailyJournalAttempt='';
 if(!wpAccess.session&&wpAccess.phase==='locked')return;
 // Preserve the original tab draft; late RPC responses cannot reopen the locked UI.
 if(state.dirty&&!flushQuickDraft())message+=' 草稿暫存未確認，請保留此分頁。';
 clearTimeout(wpAccess.timer);wpAccess.timer=null;
 const forgotten=forgetAccessSession(rawLocalStorage(),wpAccess.scope);
 if(wpAccess.remembered&&!forgotten)message+=' 瀏覽器無法確認清除登入記憶，請在共用裝置清除網站資料。';
 setCloudCredential(null);wpAccess.session=null;wpAccess.grant=null;wpAccess.people=[];wpAccess.phase='locked';wpAccess.error=message;wpAccess.busy=false;
 cloudBootstrapSequence++;state.cloud.monthToken++;state.report.token++;state.cloud.loadingMonth=false;state.cloud.phase='locked';state.cloud.user=null;isOwnerPortal=false;
 render();
}
function useAccessSession(session){
 if(!accessSessionValid(session))throw Error('公司存取回應格式無效');
 wpAccess.session={token:session.token,expiresAt:session.expiresAt};
 setCloudCredential(wpAccess.session);scheduleAccessExpiry();
}
// 首頁只傳月份及人員偏好（不是授權）；其餘明確深連結保留原完整月份契約。
function bootstrapRequest(preferredPerson=''){
 return isUnifiedPortal&&state.view==='attendance'?{month:state.month,view:'attendance',attendanceMonth:attendanceState.month,employeeId:preferredPerson||readPreferredPerson(permanentStorage())||readPreferredPerson(rawTabStorage())}:state.month;
}
let accessStartSequence=0;
async function startCloudAccess(preferredPerson=''){
 const accessStart=++accessStartSequence;
 if(!isUnifiedPortal){await initCloud(preferredPerson);return;}
 wpAccess.phase='checking';wpAccess.error='';render();
 try{
  const started=performance.now(),startup=await cloudCall('wpPortalStartup',bootstrapRequest(preferredPerson));
  if(accessStart!==accessStartSequence)return;
  const info=startup?.access;
  if(!info||!['domain','shared-code'].includes(info.mode)||typeof info.owner!=='boolean')throw Error('公司存取模式回應無效');
  if(info.mode==='shared-code'&&!validAccessScope(info.scope))throw Error('公司瀏覽器識別設定無效');
  const previousScope=wpAccess.scope,previousSession=wpAccess.session;
  wpAccess.mode=info.mode;wpAccess.scope=info.mode==='shared-code'?info.scope:'';
  if(previousScope!==wpAccess.scope)wpAccess.pendingPerson='';
  if(info.mode==='domain'&&!info.owner)throw Error('請聯絡管理員啟用公司存取碼，員工必須使用固定人員模式');
  if(info.mode==='domain'||info.owner){
   if(!startup.bootstrap||startup.bootstrap.user?.role!=='admin'||startup.bootstrap.month!==state.month)throw Error('管理員初始化回應格式不完整');
   clearTimeout(wpAccess.timer);setCloudCredential(null);wpAccess.session=null;setSharedTabStorage(false);wpAccess.phase='ready';
   // 只記錄效能時間，不輸出人員、token 或公司資料。
   const timings=startup.bootstrap.timingMs||{},server=startup.timingMs||{};
   console.info('WorkPulse startup timing (ms)',{rpc:Math.round(performance.now()-started),access:server.access,server:server.total,control:timings.control,roster:timings.roster,month:timings.month,attendance:timings.attendance});
   await initCloud(preferredPerson,startup.bootstrap);return;
  }
  setSharedTabStorage(true,accessStorage(rawTabStorage(),wpAccess.scope,'tab'));
  const stored=loadAccessSession(rawLocalStorage(),wpAccess.scope);
  let saved=previousScope===wpAccess.scope&&accessSessionValid(previousSession)?previousSession:stored;
  if(saved&&stored&&accessRenewalValid(saved,stored))saved=stored;
  if(!saved){setCloudCredential(null);wpAccess.session=null;wpAccess.phase='locked';render();return;}
  useAccessSession(saved);wpAccess.pendingPerson=accessSessionPerson(saved);
  const credential=wpAccess.session;
  if(info.renewable===true&&accessRenewalDue(credential)){
   try{
    const renewed=await cloudCall('wpAccessRenew',{action:'renew'});
    if(accessStart!==accessStartSequence||wpAccess.session!==credential)return;
    if(!accessRenewalValid(credential,renewed))throw Error('登入續期回應異常');
    // A second tab may already have stored a newer credential for the same device.
    const latest=loadAccessSession(rawLocalStorage(),wpAccess.scope);
    useAccessSession(latest&&accessRenewalValid(renewed,latest)?latest:renewed);
   }catch(error){
    if(accessStart!==accessStartSequence||wpAccess.session!==credential)return;
    // No automatic replay. An unexpired original token can still bootstrap; server rechecks authority.
    if(!accessSessionValid(credential))throw error;
   }
  }
  if(accessStart!==accessStartSequence||!wpAccess.session)return;
  wpAccess.remembered=rememberAccessSession(rawLocalStorage(),wpAccess.scope,wpAccess.session);await initCloud();
 }catch(error){if(accessStart!==accessStartSequence)return;wpAccess.phase='error';wpAccess.error=error.message||'無法確認公司存取設定';render();}
}
async function unlockSharedAccess(code){
 if(wpAccess.busy||wpAccess.phase!=='locked'||!code)return;
 if(state.cloud.saving||attendanceState.saving||readFieldPending().some(x=>fieldRecoveryBusy(x.payload.requestId))){wpAccess.error='原請求仍在處理，請稍後再試。';render();return;}
 if(state.dirty&&!flushQuickDraft()){wpAccess.error='草稿暫存未確認，請先保留資料，避免重新載入時遺失。';render();return;}
 wpAccess.busy=true;wpAccess.error='';render();
 try{
  const grant=await cloudCall('wpAccessUnlock',code);
  if(!validAccessGrant(grant))throw Error('公司人員名單回應無效');
  wpAccess.grant={token:grant.token,expiresAt:grant.expiresAt};wpAccess.people=grant.people;
  setCloudCredential(wpAccess.grant);
  let stored=wpAccess.pendingPerson;try{stored=stored||permanentStorage()?.getItem('workpulse:selected-person:v1')||'';}catch{}
  const remembered=stored?grant.people.find(p=>p.id===stored)?.id||'':readSelectedPerson(permanentStorage(),grant.people,{fallback:false});
  if(stored&&!remembered){lockSharedAccess('原固定人員已停用或不存在，請聯絡管理員。');return;}
  wpAccess.phase='choose';
  if(remembered){wpAccess.busy=false;await finishAccessPerson(remembered);if(wpAccess.phase==='choose'){lockSharedAccess(wpAccess.error||'原固定人員未確認，請聯絡管理員。');}}
  else if(!grant.people.length)wpAccess.error='尚無可用人員，請聯絡管理員建立名單。';
 }catch(error){wpAccess.phase='locked';wpAccess.error=error.message||'驗證失敗';}
 finally{wpAccess.busy=false;render();}
}
async function finishAccessPerson(id){
 if(wpAccess.busy||wpAccess.phase!=='choose'||!wpAccess.grant||!wpAccess.people.some(p=>p.id===id)||wpAccess.pendingPerson&&wpAccess.pendingPerson!==id)return;
 // Pin the chosen name before dispatch; a lost response must not permit a different choice.
 wpAccess.pendingPerson=id;
 const personStored=writeSelectedPerson(permanentStorage(),id);
 wpAccess.busy=true;wpAccess.error='';render();
 try{
  const session=await cloudCall('wpAccessBind',id);
  if(accessSessionPerson(session)!==id)throw Error('固定人員授權回應異常，請聯絡管理員');
  useAccessSession(session);wpAccess.grant=null;wpAccess.people=[];
  const sessionStored=rememberAccessSession(rawLocalStorage(),wpAccess.scope,session);
  wpAccess.remembered=sessionStored&&personStored;
  await initCloud(id);
  if(!wpAccess.remembered&&wpAccess.phase==='ready')notify('瀏覽器不允許記憶登入，下次可能需重新輸入存取碼。');
 }catch(error){wpAccess.error=error.message||'固定人員未確認，請重試。';if(!wpAccess.grant){wpAccess.phase='locked';} }
 finally{wpAccess.busy=false;render();}
}
document.addEventListener('workpulse:access-expired',()=>lockSharedAccess('公司存取工作階段無效或已到期，請重新輸入存取碼。'));
window.addEventListener('focus',()=>{if(wpAccess.session)scheduleAccessExpiry();});
root.addEventListener('submit',event=>{
 const form=event.target;
 if(form.matches?.('[data-design-form]')){event.preventDefault();if(state.view!=='design'||!designAllowed()||!designPage.canPrepare())return;try{const command=designPage.formCommand(form.dataset.designForm,Object.fromEntries(new FormData(form,event.submitter)));const pending=designPage.prepare(command);render();void pending.then(()=>{if(state.view==='design'&&designAllowed())render();});}catch(error){notify(error.message||'交易內容無效',true);}return;}
 if(!['wp-access-unlock','wp-access-person'].includes(form.id))return;
 event.preventDefault();if(wpAccess.busy)return;
 if(form.id==='wp-access-unlock'){const input=form.querySelector('#wp-company-code'),code=input.value;input.value='';void unlockSharedAccess(code);}
 else if(form.id==='wp-access-person'&&wpAccess.phase==='choose')void finishAccessPerson(form.querySelector('#wp-existing-person').value);
});

async function initCloud(preferredPerson='',prepared=null){
 if(!isCloud)return;
 // 管理員重讀也走同一已驗證啟動入口；員工仍以固定人員 token 驗證。
 if(isUnifiedPortal&&!wpAccess.session&&!prepared)return startCloudAccess(preferredPerson);
 payrollClose();invalidateAttendanceRead();
 const sequence=++cloudBootstrapSequence;state.cloud.monthToken++;state.cloud.loadingMonth=false;
 if(isUnifiedPortal&&wpAccess.mode==='shared-code'&&!wpAccess.session&&wpAccess.phase!=='ready')return;
 if(wpSharedGuest())wpAccess.phase='checking';
 state.cloud.phase='loading';state.cloud.error='';if(isUnifiedPortal){isOwnerPortal=false;state.cloud.user=null;}cancelReportRead();selectReport.clear();state.report.payload=null;state.report.applied=null;state.report.phase='idle';render();
 try{
  const payload=prepared||await cloudCall('wpSharedBootstrap',bootstrapRequest(preferredPerson));
  if(sequence!==cloudBootstrapSequence)return;
  if(!payload?.store || !payload?.user || ((isUnifiedPortal||payload.month!==undefined)&&payload.month!==state.month) || !Array.isArray(payload.store.journals))throw Error('雲端回應格式不完整');
  if(payload.user.company==='dian'&&(!wpFixedGuest()||payload.user.role!=='guest'||!Array.isArray(payload.user.capabilities)||!payload.user.capabilities.includes('dispatch.read')||payload.user.capabilities.some(k=>!['dispatch.read','dispatch.write'].includes(k))||payload.store.journals?.length||payload.store.projects?.length||payload.store.categories?.length))throw Error('工作交代身分回應異常');
  state.store={...payload.store,mode:'cloud'};state.cloud.journalDeferred=payload.journalDeferred===true;state.cloud.projectsDeferred=payload.projectsDeferred===true;state.cloud.journalError='';
  isOwnerPortal=isPrivatePortal||(isUnifiedPortal&&payload.user.role==='admin');
  if(isOwnerPortal&&!prepared){
    const owner=await cloudCall('wpOwnerBootstrap');
    if(sequence!==cloudBootstrapSequence)return;
    if(!owner || !Array.isArray(owner.employees))throw Error('管理員身分未通過驗證');
    payload.user={...payload.user,role:'admin',name:'管理員'};
  }
  const scope=isPrivatePortal?'':offlineScopeKey(payload.user,payload.offlineScope);
  if(scope!==offlineVaultStatus().scope)resetFieldRecoveryMemory();
  await offlineVault.configure(scope);
  if(sequence!==cloudBootstrapSequence)return;
  state.cloud.user=payload.user;state.cloud.phase='ready';
  if(wpFixedGuest()&&(state.store.employees.length!==1||payload.user.canWriteIds?.length!==1||payload.user.canWriteIds[0]!==state.store.employees[0].id||accessSessionPerson(wpAccess.session)!==state.store.employees[0].id))throw Error('固定人員授權回應異常');
  state.selectedPersonId=wpFixedGuest()?state.store.employees[0].id:preferredPerson&&state.store.employees.some(p=>p.id===preferredPerson)?preferredPerson:readSelectedPerson(permanentStorage(),state.store.employees);
  if(wpSharedGuest()){wpAccess.phase='ready';wpAccess.pendingPerson=state.selectedPersonId;wpAccess.remembered=writeSelectedPerson(permanentStorage(),state.selectedPersonId)&&wpAccess.remembered;}
  selectPersonId(state.selectedPersonId);
  state.draft=makeDraft(today,state.selectedPersonId);
  state.dirty=false;if(dispatchEmployee()){clearDispatch();state.view='dispatch';location.hash='/dispatch';}else{restoreQuickDraft();if(!visibleNav().some(n=>n.id===state.view)||!allowedMobileView(state.view)){state.view='attendance';location.hash='/attendance';}}
  if(prepared&&workspaceView(state.view)==='insights'&&!reportDateError()){
   const result=initialMonthlyReport(prepared,state.report.filters);
   if(result){state.report.payload=result;state.report.applied={...state.report.filters};state.report.phase='ready';}
  }
  if(workspaceView(state.view)==='attendance'){attendanceState.phase='idle';attendanceState.canExportBatch=false;attendanceState.canExportExcel=false;}
  render();
  if(state.view==='team'&&payload.user.role==='admin')refreshTeam();
  if(state.view==='insights'&&state.report.phase==='idle')loadCloudReport();
  if(state.view==='attendance')activateAttendancePage(payload.initialAttendance);
  activateJournalPage();
  if(state.view==='design')activateDesignPage();
 }catch(e){if(sequence!==cloudBootstrapSequence)return;state.cloud.phase='error';state.cloud.error=e.message||'連線失敗';if(wpSharedGuest()){wpAccess.phase='error';wpAccess.error=state.cloud.error;}render();}
}
async function loadCloudMonth(month,focusDate=null,focusEmployee=null){
 if(!isCloud)return;
 if(state.cloud.phase!=='ready'||state.cloud.saving)return;
 if(!flushQuickDraft())return;
 state.cloud.loadingMonth=true;state.cloud.journalError='';const token=++state.cloud.monthToken;render();
 try{
  const projectsDeferred=state.cloud.projectsDeferred;
  const result=await cloudCall('wpSharedLoadMonth',projectsDeferred?{month,includeProjects:true}:month);
  if(token!==state.cloud.monthToken)return;
  if(result?.month!==month||!Array.isArray(result.journals)||(projectsDeferred&&!Array.isArray(result.projects)))throw Error('月份日誌回應不完整');
  const wasDeferred=state.cloud.journalDeferred;state.store={...state.store,journals:result.journals,...(projectsDeferred?{projects:result.projects}:{})};state.month=month;state.cloud.journalDeferred=false;state.cloud.projectsDeferred=false;
  if(focusDate){if(focusEmployee)selectPersonId(focusEmployee);state.draft=makeDraft(focusDate,focusEmployee||state.selectedPersonId);state.dirty=false;restoreQuickDraft(focusDate);}
  else if(wasDeferred&&!state.dirty){state.draft=makeDraft(state.draft.date,state.selectedPersonId);restoreQuickDraft();}
  return true;
 }catch(e){if(token===state.cloud.monthToken){state.cloud.journalError='日誌讀取失敗：'+(e.message||'未知錯誤');notify(state.cloud.journalError,true);}return false;}
 finally{if(token===state.cloud.monthToken){state.cloud.loadingMonth=false;render();}}
}
async function saveCloudJournal(){
 if(offlineVaultStatus().busy||state.cloud.saving||state.cloud.loadingMonth||state.cloud.journalDeferred||state.cloud.phase!=='ready')return;
 if(state.draftOffer)return;
 let d;try{d=prepareJournalSubmission(state.draft,journalFor(state.store,state.draft.date,state.draft.employeeId));}catch(e){notify(e.message,true);return;}
 if(!d.date || !d.employeeId || !d.tasks.some(t=>String(t.category||'').trim())){notify('請選日期、人員並至少選擇一個工作類型',true);return;}
 const hours=d.tasks.reduce((sum,t)=>sum+(Number(t.hours)||0),0);
 if(d.tasks.some(t=>Number(t.hours)<0||Number(t.hours)>24) || hours>24){notify('每日總工時不可超過 24 小時',true);return;}
 state.saveRequestId=state.saveRequestId||uid();
 const request={requestId:state.saveRequestId,expectedRevision:d.revision||0,date:d.date,employeeId:d.employeeId,
  note:d.note,tomorrow:d.tomorrow,tasks:d.tasks.filter(t=>String(t.category||'').trim()).map(t=>({...t,title:t.title?.trim()||t.category}))};
 const startedAt=Date.now();flushQuickDraft();state.cloud.saving=true;render();
 try{
  const result=await fieldSave('wpSharedSaveJournal',request);
  if(!result?.ok || !result.journal)throw Error('雲端回傳資料不完整，請先重新整理再嘗試');
  state.saveRequestId=null;
  state.store={...state.store,journals:[...state.store.journals.filter(j=>!(j.date===result.journal.date && j.employeeId===result.journal.employeeId)),result.journal]};
  state.draft=makeDraft(result.journal.date,result.journal.employeeId);state.draftOffer=null;
  cancelReportRead();selectReport.clear();state.report.payload=null;state.report.applied=null;state.report.phase='idle';
  rememberDescriptions(descriptionStorage(),result.journal.employeeId,result.journal.tasks);
  state.dirty=false;clearTimeout(draftTimer);clearQuickDraft(draftStorage(),draftAccount(),state.draft.date,state.draft.employeeId);await flushOfflineVault();state.draftStatus='已正式儲存至 Google Sheets';
  notify((result.deduplicated?'已確認此筆工作日誌存在雲端':'工作日誌已儲存')+'（'+((Date.now()-startedAt)/1000).toFixed(1)+' 秒）');
 }catch(e){
  notify('雲端儲存未確認：'+(e.message||'請重新嘗試')+'。保留目前草稿，請勿重新填寫。',true);
 }finally{state.cloud.saving=false;render();}
}
root.addEventListener('keydown',event=>{
 const tab=event.target.closest('[data-action="daily-tab"]');if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 event.preventDefault();
 const tabs=[...root.querySelectorAll('[data-action="daily-tab"]')],next=event.key==='Home'?tabs[0]:event.key==='End'?tabs.at(-1):tabs.find(t=>t!==tab);
 if(next){next.click();next.focus({preventScroll:true});}
});
root.addEventListener('click', async event=>{
 const button=event.target.closest('[data-action]');if(!button)return;
 const action=button.dataset.action;
 if(action==='access-dispatch-check'&&isUnifiedPortal&&['locked','error'].includes(wpAccess.phase)&&!wpAccess.busy){const msg=root.querySelector('[data-dispatch-identity-status]');if(!msg)return;button.disabled=true;msg.textContent='檢查中…';try{const result=await cloudCall('wpDispatchIdentityCheck',{companyId:'dian'});if(msg.isConnected)msg.textContent=dispatchIdentityMessage(result);}catch(e){if(msg.isConnected)msg.textContent='個人帳號檢查未完成，請聯絡管理員確認部署。';}finally{if(button.isConnected)button.disabled=false;}return;}
 if(action==='access-retry'){void startCloudAccess();return;}
 if(action==='access-reset-grant'&&wpAccess.phase==='choose'&&!wpAccess.busy){lockSharedAccess();return;}
 if(action==='access-lock'&&wpSharedGuest()){if(designPage.busy())return;if(dispatchStorage.busy||dispatchRoster.busy||dispatchMembers.busy)return;if(dispatchEmployee()&&(dispatchDirty||dispatchStorage.pending)&&!await confirmLeave('未確認的工作單','登出將清除目前分頁工作單，請先確認是否儲存。確定登出？','登出'))return;if(state.cloud.saving||attendanceState.saving||wpAccess.busy||readFieldPending().some(x=>fieldRecoveryBusy(x.payload.requestId)))return;if(state.dirty&&!flushQuickDraft()){notify('草稿暫存失敗，請先保留內容',true);return;}if(await confirmLeave('請確認','登出此瀏覽器？未提交資料仍留在本分頁，重新驗證後才能查看。','確定'))lockSharedAccess();return;}
 if(isUnifiedPortal&&wpAccess.phase!=='ready')return;
 if(action.startsWith('design-')){
  if(state.view!=='design'||!designAllowed())return;
  if(action==='design-tab'){if(!designPage.busy()){designPage.select(button.dataset.tab);render();}return;}
  if(designPage.busy())return;
  if(action==='design-capture'){designPage.toggleCapture();render();return;}
  if(action==='design-task'||action==='design-template-add'||action==='design-catalog-import'){
   if(!designPage.canPrepare())return;
   try{
    const mode=button.dataset.mode,kind=action==='design-catalog-import'?'template.import':action==='design-template-add'?'task.add-template':mode==='up'||mode==='down'?'task.reorder':mode==='complete'?'task.complete':mode==='remove'?'task.remove':'';
    const command=designPage.formCommand(kind,{projectId:button.dataset.project,id:button.dataset.task,templateId:button.dataset.template,direction:mode});
    const pending=designPage.prepare(command);render();await pending;if(state.view==='design'&&designAllowed())render();
   }catch(e){notify(e.message,true);}return;
  }
  if(action==='design-refresh'){const pending=designPage.refresh();render();await pending;if(state.view==='design'&&designAllowed())render();return;}
  if(action==='design-commit'||action==='design-resolve'){
   const intent=designPage.pending();if(!intent)return;
   const committed=intent.receipt.state==='committed';
   const ok=await confirmLeave(action==='design-commit'?'正式提交交易':committed?'確認已入帳':'取消未提交交易',action==='design-commit'?'確定提交畫面所列原交易？':committed?'確認已核對入帳紀錄？':'取消後原交易不得再執行，確定取消？','確認');
   if(!ok||state.view!=='design'||!designAllowed()||designPage.pending()!==intent||designPage.busy())return;
   const pending=action==='design-commit'?designPage.commit():designPage.resolve();render();await pending;if(state.view==='design'&&designAllowed())render();
  }
  return;
 }
 if(action==='sidebar-toggle'){sidebarCollapsed=!sidebarCollapsed;applySidebarState();return;}
 if(action==='workspace-select'){if(dispatchEmployee())return;const view=workspaceEntry(button.dataset.company,companyPreviewAllowed());if(!view||workspaceForView(view)===workspaceForView(state.view))return;if(companySwitchBlocked(view)){notify('請先儲存或捨棄目前修改，再切換公司',true);return;}changeView(view);root.querySelector('.wp-mobile-company')?.removeAttribute('open');focusPageContent();return;}
 if(state.view==='dispatch'&&action.startsWith('brief-member-')){
  if(dispatchEmployee())return;
  if(!isCloud||!companyPreviewAllowed()||dispatchCapture||dispatchMembers.busy||dispatchRoster.busy||dispatchStorage.busy)return;
  const a=dispatchMembers;
  if(action==='brief-member-edit'){
   const person=a.data?.people.find(p=>p.id===button.dataset.id);
   if(!person||!person.active&&!person.email)return;
   a.edit={personId:person.id,email:person.email,active:person.active,role:person.active?(person.role==='unassigned'?'viewer':person.role):'disabled'};a.pending=null;a.error='';a.message='';render();return;
  }
  if(action==='brief-member-cancel'){a.edit=null;a.pending=null;a.error='';render();return;}
  if(!['brief-member-load','brief-member-save'].includes(action))return;
  const saving=action==='brief-member-save';
  if(saving&&(!a.edit||!a.data))return;
  if(saving&&!validMemberEmail(a.edit.email,a.data.domain)){a.error='請輸入公司網域個人帳號';render();return;}
  if(!saving&&a.edit&&!await confirmLeave('重新讀取成員設定','放棄目前未儲存的成員設定？','讀取'))return;
  if(dispatchMembers!==a||state.view!=='dispatch'||!companyPreviewAllowed()||a.busy||dispatchStorage.busy||dispatchRoster.busy)return;
  const payload=saving?(a.pending??={companyId:'dian',personId:a.edit.personId,email:a.edit.email.trim().toLowerCase(),role:a.edit.role,expectedRevision:a.data.revision,requestId:uid()}):{companyId:'dian'};
  if(!saving){a.edit=null;a.pending=null;a.data=null;}
  a.busy=true;a.error='';a.message='';render();
  try{
   const result=validateDispatchMembers(await cloudCall(saving?'wpOwnerSaveDispatchMember':'wpOwnerDispatchMembers',payload));
   if(dispatchMembers!==a||state.view!=='dispatch'||!companyPreviewAllowed())return;
   if(saving){const person=result.people.find(p=>p.id===payload.personId);if(result.revision!==payload.expectedRevision+1||person?.email!==payload.email||person?.role!==payload.role)throw Error('儲存結果不符，請重新讀取核對');}
   a.data=result;a.edit=null;a.pending=null;a.message=saving?'設定已儲存，正式成員入口尚未開放。':'';
  }catch(e){if(dispatchMembers===a)a.error=(e.message||'成員設定操作失敗')+(saving?'；若結果不明，請重新讀取核對。':'');}
  finally{if(dispatchMembers===a){a.busy=false;if(state.view==='dispatch'&&companyPreviewAllowed())render();}}
  return;
 }
 if(state.view==='dispatch'&&(action.startsWith('brief-store-')||(isCloud&&action==='brief-preview'&&dispatchCanWrite()&&(dispatchStorage.pending||!briefIsSaved(dispatchStorage.saved,dispatchDraft))))){
  if(!isCloud||!companyPreviewAllowed()||dispatchCapture||dispatchRoster.busy||dispatchStorage.busy||dispatchMembers.busy)return;
  const a=dispatchStorage,original=dispatchDraft;
  const saving=action==='brief-preview',history=action==='brief-store-history',loading=['brief-store-load','brief-store-open'].includes(action);
  if(!saving&&!history&&!loading||saving&&!dispatchCanWrite())return;
  const date=action==='brief-store-open'?button.dataset.date:original.date;
  if(!briefWeekday(date)){a.error='請選擇有效日期';render();return;}
  if(saving&&!validStoredDraft(original)){a.error=briefValidation(original)||'工作單超過儲存限制：30項、地點300字、工作500字、人員200字、備註1000字';render();return;}
  if(loading&&a.pending&&date!==a.pending.draft.date){a.error='請先讀取前一次待核對的儲存日期 '+a.pending.draft.date+'，再切換其他日期。';render();return;}
  if(loading&&(dispatchDirty||a.pending)&&!await confirmLeave('讀取工作單','將以指定日期的雲端紀錄取代目前畫面，未儲存修改將遺失。是否繼續？','讀取'))return;
  if(dispatchStorage!==a||state.view!=='dispatch'||!companyPreviewAllowed()||dispatchDraft!==original||a.busy||dispatchRoster.busy||dispatchMembers.busy)return;
  const month=date.slice(0,7);
  const same=a.pending&&JSON.stringify(a.pending.draft)===JSON.stringify(original);
  if(saving&&a.pending&&!same){a.error='前一次儲存尚未確認，請先讀取原日期核對；不要以新內容重送。';render();return;}
  const payload=saving?(same?a.pending:{companyId:'dian',draft:original,expectedRevision:briefExpectedRevision(a.saved,date),requestId:uid()}):history?{companyId:'dian',month}:{companyId:'dian',date};
  if(saving)a.pending=payload;
  a.busy=true;a.error='';a.message='';render();
  try{
   const raw=dispatchEmployee()?await cloudCall('wpDispatchAccess',{...payload,action:saving?'save':history?'history':'read'}):await cloudCall(saving?'wpOwnerSaveDispatchBrief':history?'wpOwnerDispatchHistory':'wpOwnerDispatchBrief',payload);
   if(dispatchStorage!==a||state.view!=='dispatch'||!companyPreviewAllowed())return;
   if(history){a.history=validateBriefHistory(raw,month);}
   else{
    const r=validateBriefRecord(raw,date);
    if(saving&&(!briefIsSaved(r,original)||r.revision!==payload.expectedRevision+1))throw Error('儲存回應與送出內容不符，請重新讀取核對');
    a.saved=r;a.pending=null;dispatchDraft=r.draft||createDailyBrief(date);dispatchDirty=false;dispatchError='';
    a.message=saving?'已儲存 '+date:r.revision?'已載入 '+date+'，版本 '+r.revision:'該日期尚無工作單，可開始填寫';
    if(saving){a.history=null;desktopMotion.clear();dispatchCapture=true;}
   }
  }catch(e){if(dispatchStorage===a)a.error=(e.message||'工作單操作失敗')+(saving?'；請保留內容，重送原請求或讀取該日核對。':'');}
  finally{if(dispatchStorage===a){a.busy=false;if(state.view==='dispatch'&&companyPreviewAllowed()){render();if(dispatchCapture){window.scrollTo({top:0,behavior:'instant'});root.querySelector('#wp-brief-title')?.focus({preventScroll:true});}}}}
  return;
 }
 if(state.view==='dispatch'&&action.startsWith('brief-roster-')){
  if(!isCloud||!companyPreviewAllowed()||dispatchCapture||dispatchRoster.busy||dispatchStorage.busy||dispatchMembers.busy)return;
  const a=dispatchRoster;
  if(dispatchEmployee()&&(action!=='brief-roster-load'||!dispatchCanWrite()))return;
  if(action==='brief-roster-new'||action==='brief-roster-edit'){
   if(!a.data)return;
   const person=action==='brief-roster-edit'?a.data.people.find(p=>p.id===button.dataset.id):{id:'',name:'',active:true};
   if(!person)return;a.edit={...person};a.pending=null;a.error='';render();return;
  }
  if(action==='brief-roster-cancel'){a.edit=null;a.pending=null;a.error='';render();return;}
  if(!['brief-roster-load','brief-roster-save'].includes(action))return;
  const saving=action==='brief-roster-save';
  if(saving&&(!a.edit||!a.data))return;
  if(saving&&!a.edit.name.trim()){a.error='請填寫人員姓名';render();return;}
  if(!saving){a.edit=null;a.pending=null;a.data=null;}
  const payload=saving?(a.pending??={companyId:'dian',id:a.edit.id,name:a.edit.name,active:a.edit.active,expectedRevision:a.data.revision,requestId:uid()}):{companyId:'dian'};
  a.busy=true;a.error='';render();
  try{
   const result=validateDispatchRoster(dispatchEmployee()?await cloudCall('wpDispatchAccess',{action:'roster',companyId:'dian'}):await cloudCall(saving?'wpOwnerSaveDispatchPerson':'wpOwnerDispatchRoster',payload));
   if(dispatchRoster!==a||state.view!=='dispatch'||!companyPreviewAllowed())return;
   a.data=result;a.edit=null;a.pending=null;if(saving)resetDispatchMembers();
  }catch(e){if(dispatchRoster===a)a.error=(e.message||'名單操作失敗')+(saving?'；若結果不明，請重新讀取名單核對。':'');}
  finally{if(dispatchRoster===a){a.busy=false;if(state.view==='dispatch'&&companyPreviewAllowed())render();}}
  return;
 }
 if(state.view==='dispatch'&&action.startsWith('brief-')){
  if(!companyPreviewAllowed()||dispatchRoster.busy||dispatchStorage.busy||dispatchMembers.busy)return;
  if(action==='brief-preview'&&!dispatchCapture){
   if(!dispatchCanWrite()&&!briefIsSaved(dispatchStorage.saved,dispatchDraft))return;
   dispatchError=briefValidation(dispatchDraft);
   if(dispatchError){const message=root.querySelector('#wp-brief-error');if(message)message.textContent=dispatchError;return;}
   desktopMotion.clear();dispatchCapture=true;render();window.scrollTo({top:0,behavior:'instant'});root.querySelector('#wp-brief-title')?.focus({preventScroll:true});return;
  }
  if(action==='brief-edit'&&dispatchCapture){dispatchCapture=false;render();desktopMotion.feedback(root.querySelector('.wp-brief-editor'));window.scrollTo({top:0,behavior:'instant'});root.querySelector('[data-brief-field="date"]')?.focus({preventScroll:true});return;}
  if(dispatchCapture||!dispatchCanWrite())return;
  if(action==='brief-add'){dispatchDraft=addBriefTask(dispatchDraft);dispatchDirty=true;dispatchError='';render();const field=root.querySelector('[data-brief-field="work"][data-index="'+(dispatchDraft.tasks.length-1)+'"]');desktopMotion.feedback(field?.closest('.wp-brief-edit-task'));field?.focus();return;}
  if(action==='brief-remove'){const next=removeBriefTask(dispatchDraft,Number(button.dataset.index));if(next!==dispatchDraft){dispatchDraft=next;dispatchDirty=true;dispatchError='';render();const add=root.querySelector('[data-action="brief-add"]');desktopMotion.feedback(add);add?.focus();}return;}
  if(action==='brief-reset'){if(dispatchStorage.pending){dispatchStorage.error='前一次儲存尚未確認，請先讀取該日期核對。';render();return;}if(!dispatchDirty||await confirmLeave('清空工作單','目前未存檔的內容將全部清除，確定繼續？','清空')){if(state.view!=='dispatch'||!companyPreviewAllowed())return;clearDispatch();render();root.querySelector('[data-brief-field="date"]')?.focus();}return;}
  return;
 }
 if(state.view==='dispatch'&&!['dismiss-toast','skip-content'].includes(action))return;
 if(action==='dismiss-toast'){dismissToast();return;}
 if(action==='skip-content'){focusPageContent();return;}
 if(action==='pwa-install'||action==='pwa-help'){handlePwaAction(action);return;}
 if(offlineVaultStatus().busy)return;
 if(['vault-enable','vault-disable','vault-open-draft'].includes(action)){
  if(!isCloud||state.cloud.phase!=='ready'||state.cloud.saving||attendanceState.saving||offlineVaultStatus().busy||readFieldPending().some(x=>fieldRecoveryBusy(x.payload.requestId)))return;
  if(action==='vault-open-draft'){
   const date=button.dataset.date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return;
   if(button.dataset.kind==='attendance'){
    if(attendanceState.dirty&&!await confirmLeave('請確認','目前出勤尚未正式提交，確定切換日期？','確定'))return;
    if(attendanceState.scheduleDirty||attendanceState.scheduleSaving){notify('請先處理尚未儲存的班表',true);return;}
    attendanceState.date=date;attendanceState.month=date.slice(0,7);changeView('attendance');return;
   }
   if(state.dirty&&!await requireDiscard())return;const stored=readQuickDraft(draftStorage(),draftAccount(),draftAge(),date,state.selectedPersonId);
   if(!stored||stored.date!==date){notify('草稿已不存在或超過保留期限',true);return;}
   const person=state.selectedPersonId;
   const reopen=()=>{if(state.selectedPersonId!==person||state.month!==date.slice(0,7))return;state.draft=makeDraft(date,person);state.dirty=false;state.saveRequestId=null;restoreQuickDraft(date,true);changeView('entry');};
   if(state.cloud.journalDeferred||state.month!==date.slice(0,7)){void loadCloudMonth(date.slice(0,7)).then(ok=>{if(ok)reopen();});return;}reopen();return;
  }
  if(action==='vault-enable'){
   if(!await confirmLeave('請確認','僅限公司授權的專用裝置。啟用後未提交的工作內容會留在此瀏覽器，即使關閉亦可能保留；資料未加密，不可在共用裝置啟用。確定繼續？','確定'))return;
   if(!fieldRecoveryDurable()&&offlineVaultStatus().phase!=='error'){notify('目前有未確認的暫存資料，請先保存原始請求再啟用',true);return;}
   flushQuickDraft();void offlineVault.enable().then(ok=>{if(ok){if(!state.dirty)restoreQuickDraft();if(attendanceState.phase==='ready'&&!attendanceState.dirty&&attendanceState.draft)attendanceSelectDate(attendanceState.date);notify('持久暫存已啟用，仍須正式儲存至 Google Sheets');}else notify('無法啟用持久暫存，請核對離線狀態',true);render();});return;
  }
  if(!await confirmLeave('請確認','清除目前帳號與部署的 IndexedDB 副本，保留此分頁暫存。若有未核對的歷史持久副本將無法復原；請先保存重要資料。確定清除？','確定'))return;
  flushQuickDraft();void offlineVault.disable().then(ok=>{notify(ok?'持久副本已清除，仍保留此分頁暫存':'清除未確認，請查看離線狀態',!ok);render();});return;
 }
 if(action==='field-retry'||action==='field-discard'||action==='field-download'){
  if(offlineVaultStatus().busy)return;
  const id=button.dataset.id;
  if(!isCloud||!readFieldPending().some(x=>x.payload.requestId===id&&x.payload.employeeId===state.selectedPersonId))return;
  if(action==='field-download'){
   const item=readFieldPending().find(x=>x.payload.requestId===id&&x.payload.employeeId===state.selectedPersonId);
   if(!item||fieldRecoveryBusy(id)||!await confirmLeave('請確認','下載未確認的原始請求供人工核對，不代表已儲存；請妥善保管公司資料。確定下載？','確定'))return;
   download('WorkPulse-pending-'+item.payload.date+'-'+id+'.json',JSON.stringify({format:'workpulse-pending-v1',notConfirmed:true,...item},null,2),'application/json');return;
  }
  if(action==='field-discard'){
   if(await confirmLeave('請確認','請先查閱雲端確認原請求是否已儲存。移除只會清除此裝置目前的待同步請求，不會刪除雲端紀錄。確定移除？','確定'))removeFieldPending(id);
   return;
  }
  if(state.cloud.phase!=='ready'||state.cloud.saving||attendanceState.saving||fieldRecoveryBusy(id))return;
  if(!await confirmLeave('請確認','以相同識別碼與原始資料重送？完成後請重新讀取對應紀錄；目前草稿不會被覆蓋。','確定'))return;
  retryFieldPending(id,state.selectedPersonId).then(()=>notify('雲端已確認原始請求。請重新讀取對應日期，核對並視需要捨棄舊草稿。'))
   .catch(error=>notify('同步未完成：'+error.message,true));
  return;
 }
 if(action==='person-menu'){
  if(wpFixedGuest())return;
  if(isCloud&&(state.cloud.phase!=='ready'||state.cloud.loadingMonth||state.cloud.saving))return;
  if(openMobileSheet(button,'目前操作人員',state.store.employees.map(p=>({value:p.id,label:p.name,selected:p.id===state.selectedPersonId})),id=>changeSelectedPerson(id)))return;
  const box=button.closest('.wp-person-picker'),menu=box?.querySelector('.wp-person-menu');
  if(menu){menu.hidden=!menu.hidden;button.setAttribute('aria-expanded',String(!menu.hidden));if(menu.hidden)desktopMotion.clearFeedback();else desktopMotion.feedback(menu);}
  return;
 }
 if(action==='person-select'){if(wpFixedGuest())return;changeSelectedPerson(button.dataset.id);return;}
 if(action==='description-show'){const input=document.querySelector('textarea[data-task="'+Number(button.dataset.index)+'"][data-field="description"]');updateDescriptionSuggestions(input,true);return;}
 if(action==='description-use'){
  const index=Number(button.dataset.index);
  const textarea=document.querySelector('textarea[data-task="'+index+'"][data-field="description"]');
  const suggestions=descriptionSuggestions(descriptionStorage(),state.selectedPersonId,
    button.dataset.all==='1'?'':textarea?.value||'',state.store.journals);
  const value=suggestions[Number(button.dataset.suggestion)];
  if(textarea&&value){
   textarea.value=value;
   const task=state.draft.tasks[index];if(task)task.description=value;
   markDraftDirty();updateTaskPreview(index);
   const popover=document.querySelector('[data-description-suggestions="'+index+'"]');
   if(popover)popover.hidden=true;
   textarea.focus();
  }
  return;
 }
 if(action==='retry-cloud'){initCloud();return;}
 if(['migration-check','migration-clear','migration-review-download'].includes(action)){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||migrationReviewState.busy)return;
  if(action==='migration-clear'){clearMigrationReview();render();return;}
  if(action==='migration-review-download'){if(await confirmLeave('請確認','核對結果包含人員識別，請存放私人位置。確定下載？','確定'))downloadMigrationReview();return;}
  const promise=runMigrationReview(adminState.data?.employees||[]);render();promise.finally(()=>render());return;
 }
 if(action==='maintenance-recovery'||action==='maintenance-recovery-download'){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||maintenanceState.busy)return;
  if(action==='maintenance-recovery-download'){if(await confirmLeave('請確認','復原 JSON 包含員工工作內容，請存放私人位置。確定下載？','確定'))downloadMaintenanceRecovery();return;}
  const promise=previewMaintenanceRecovery(button.dataset.id);render();promise.finally(()=>render());return;
 }
 if(action.startsWith('backup-center-')){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||backupCenterState.busy)return;
  let promise;const month=document.querySelector('#backup-center-month')?.value||state.month;backupCenterState.month=month;
  if(action==='backup-center-load')promise=loadBackupPlan();
  if(action==='backup-center-pause'&&await confirmLeave('請確認','暫停全公司日誌及出勤正式儲存？請通知同仁保留草稿。','確定'))promise=setBackupPause(true);
  if(action==='backup-center-unpause'&&await confirmLeave('請確認','已核對備份結果，恢復日誌及出勤儲存？','確定'))promise=setBackupPause(false);
  if(action==='backup-center-folder'&&await confirmLeave('請確認','建立或重用公司持有者專用備份資料夾？不會修改正式資料。','確定'))promise=prepareBackupFolder();
  if(action==='backup-center-all'||action==='backup-center-month'||action==='backup-center-control'){
   if(!await confirmLeave('請確認','建立獨立 Drive 副本。請先確認暫停填寫；全部備份為逐檔處理，並非原子快照。確定執行？','確定'))return;
   promise=startBackupBatch(action.endsWith('-all')?'all':action.endsWith('-control')?'control':month,render);
  }
  if(action==='backup-center-resume'&&await confirmLeave('請確認','已確認私人 Drive 的副本狀態，使用相同請求識別碼繼續？','確定'))promise=continueBackupBatch(render);
  if(action==='backup-center-report'){downloadBackupReport();return;}
  if(action==='backup-center-json'&&await confirmLeave('請確認','JSON 包含公司私人工作資料，僅供核對，不能直接匯入。確定下載？','確定'))promise=exportBackupValues(document.querySelector('#backup-json-target')?.value||month);
  if(action==='backup-center-compare')promise=compareBackupCopies(month,document.querySelector('#backup-source-id')?.value,document.querySelector('#backup-copy-id')?.value);
  if(action==='backup-center-isolation')promise=checkRestoreIsolation(document.querySelector('#backup-restore-control')?.value,document.querySelector('#backup-restore-from')?.value||'');
  if(promise){render();promise.finally(()=>render());}return;
 }
 if(action==='integrity-check'||action==='integrity-download'){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||integrityState.busy)return;
  if(action==='integrity-download'){downloadMonthIntegrity();return;}
  const month=document.querySelector('#integrity-month')?.value;if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||'')){notify('請選擇有效月份',true);return;}
  const promise=loadMonthIntegrity(month);render();promise.finally(()=>render());return;
 }
 if(action==='deployment-check'){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||deploymentCheckState.busy)return;
  const promise=loadDeploymentCheck();render();promise.finally(()=>render());return;
 }
 if(action==='maintenance-load'||action==='maintenance-backup'){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||maintenanceState.busy)return;
  const month=document.querySelector('[data-maintenance-month]')?.value||state.month;
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)){notify('請選擇有效月份',true);return;}
  maintenanceState.month=month;
  if(action==='maintenance-backup'&&!await confirmLeave('請確認','建立獨立私人備份，不會覆寫正式資料。建議目前沒有其他人填寫。確定執行？','確定'))return;
  const promise=action==='maintenance-load'?loadMaintenance(month):backupMaintenance(button.dataset.target==='control'?'control':month);render();promise.finally(()=>render());return;
 }
 // 設定分區與權限 RPC 分開處理；切換本身不發送 RPC。
 if(action==='admin-section'){if(state.view==='team'&&state.cloud.user?.role==='admin')selectAdminSection(button.dataset.section);return;}
 if(action.startsWith('design-setup-')){
  const allowed=()=>isUnifiedPortal&&isOwnerPortal&&state.cloud.user?.role==='admin'&&state.view==='team'&&adminSection==='design-setup';
  if(!allowed()||designSetup.busy())return;
  let create=false;
  if(action==='design-setup-create'){
   if(!designSetup.canCreate()||!await confirmLeave('建立私人美工資料庫','請確認從未建立美工資料庫。只建立一份私人空庫，保持寫入停用；既有或中斷設定會拒絕建立。','確認建立'))return;
   create=true;
  }else if(action!=='design-setup-load')return;
  if(!allowed()||create&&!designSetup.canCreate())return;
  const task=designSetup.load(create);render();await task;if(allowed())render();return;
 }
 if(action.startsWith('access-admin-')){
  if(!isUnifiedPortal||!isOwnerPortal||state.cloud.user?.role!=='admin'||state.view!=='team'||accessAdminState.busy)return;
  if(action==='access-admin-hide'){clearAccessAdminCode();render();return;}
  const personId=accessAdminState.personId,p=accessAdminState.data?.people?.find(x=>x.id===personId);
  let input;
  if(action==='access-admin-load')input={action:'status'};
  if(action==='access-admin-pair'&&accessPersonReady(accessAdminState.data,p)&&await confirmLeave('產生專屬配對碼','為 '+p.name+' 產生新配對碼？未使用的舊碼將失效。','產生'))input={action:'pair',personId};
  if(action==='access-admin-revoke'&&p&&accessAdminState.data?.devices?.some(x=>x.deviceId===button.dataset.id&&x.personId===personId)&&await confirmLeave('撤銷裝置','該裝置將失去登入資格，其他裝置不受影響。','撤權'))input={action:'revoke',deviceId:button.dataset.id};
  if(action==='access-admin-save-role'&&p&&accessAdminState.data?.rolesEnabled){
   const panel=document.querySelector('[data-wp-access-admin]');
   if(!panel)return;
   const role={personId,roles:[...panel.querySelectorAll('[data-access-role]:checked')].map(x=>x.dataset.accessRole),grants:[...panel.querySelectorAll('[data-access-grant]:checked')].map(x=>x.dataset.accessGrant),active:panel.querySelector('[data-access-role-active]')?.checked===true,expectedRevision:p.role?.revision||0};
   if(await confirmLeave('儲存正式角色','此變更立即影響 '+p.name+' 的正式資料存取權限。','儲存'))input={action:'role',role};
  }
  if(input&&state.view==='team'&&state.cloud.user?.role==='admin'&&isOwnerPortal&&!accessAdminState.busy){const pending=runAccessAdmin(input,()=>{if(state.view==='team')render();});render();await pending;if(state.view==='team'&&state.cloud.user?.role==='admin')render();}
  return;
 }
 if(action==='admin-refresh'){if(adminState.saving)return;if(adminState.dirty&&!await confirmLeave('請確認','尚未儲存的團隊資料會遺失，確定重新整理？','確定'))return;resetAdminEditor();refreshTeam();return;}
 if(action==='admin-tab'){if(adminState.saving)return;if(adminState.dirty&&!await confirmLeave('請確認','要放棄尚未儲存的變更嗎？','確定'))return;setAdminTab(button.dataset.kind);render();return;}
 if(action==='admin-new'){if(adminState.saving)return;if(adminState.dirty&&!await confirmLeave('請確認','要放棄尚未儲存的變更嗎？','確定'))return;editAdmin(button.dataset.kind);render();const field=document.querySelector('[data-admin-field="name"]');if(field){const card=field.closest('section');if(isMobileViewport()){card?.classList.add('wp-new-focus');if(card)expirePageHighlight(card);}else desktopMotion.feedback(card);card?.scrollIntoView?.({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});field.focus({preventScroll:true});}return;}
 if(action==='admin-edit'){if(adminState.saving)return;if(adminState.dirty&&!await confirmLeave('請確認','要放棄尚未儲存的變更嗎？','確定'))return;editAdmin(button.dataset.kind,button.dataset.id);render();const field=document.querySelector('[data-admin-field="name"]');desktopMotion.feedback(field?.closest('section'));field?.closest('section')?.scrollIntoView({block:'center',behavior:'instant'});field?.focus({preventScroll:true});return;}
 if(action==='admin-cancel'){if(adminState.saving)return;if(adminState.dirty&&!await confirmLeave('請確認','確定放棄尚未儲存的變更？','確定'))return;resetAdminEditor();render();return;}
 if(action==='annual-usage-read'){const pending=loadAnnualUsage();render();pending.then(changed=>{if(changed)render();});return;}
 if(action==='annual-usage-confirm'){if(await confirmLeave('核對特休資料','確認本期所有歷史特休均已登記、每日應給假8小時且沒有遞延或其他調整？僅計算本期參考餘額，不會核准或修改紀錄。','確認')){confirmAnnualUsage();render();}return;}
 if(action==='admin-save'){
   if(adminState.saving)return;
   if(adminState.draft && adminState.draft.active===false && !await confirmLeave('請確認','停用後該資料將不再可用，但歷史紀錄會保留。確定儲存？','確定'))return;
   saveAdmin().then(async r=>{
     // Render the freshly loaded owner roster immediately; bootstrap refresh is separate.
     render();
     const updated=await cloudCall('wpSharedBootstrap',state.month);
     state.store={...updated.store,mode:'cloud'};state.cloud.journalDeferred=false;state.cloud.projectsDeferred=false;state.cloud.journalError='';state.selectedPersonId=readSelectedPerson(permanentStorage(),state.store.employees);
     selectPersonId(state.selectedPersonId);
     if(isPrivatePortal){const owner=await cloudCall('wpOwnerBootstrap');if(!Array.isArray(owner?.employees))throw Error('管理員身分未通過驗證');updated.user={...updated.user,role:'admin',name:'管理員'};}
     if(isUnifiedPortal)isOwnerPortal=updated.user?.role==='admin';
     state.cloud.user=updated.user;cancelReportRead();selectReport.clear();state.report.payload=null;state.report.applied=null;state.report.phase='idle';
     if(updated.user?.role!=='admin'){state.view='overview';location.hash='/overview';}
     else if(!canEditJournal(state.draft?.employeeId)){state.draft=makeDraft(today,state.selectedPersonId);state.dirty=false;restoreQuickDraft();}
     render();notify(r.deduplicated?'已確認資料儲存結果':'團隊資料已更新');
   }).catch(e=>{render();notify((adminState.draft?'變更未確認：':'管理資料已確認更新，但重新同步失敗：')+(e.message||'未知錯誤'),true);});
   render();return;
 }
 if(state.cloud.phase==='error' || state.cloud.phase==='loading')return;
 if(action==='local-rename-start'){
   if(isCloud)return;
   const kind=button.dataset.kind,id=button.dataset.id;
   if(!((kind==='employee'&&state.store.employees.some(e=>e.id===id))||
        (kind==='project'&&state.store.projects.includes(id))||
        (kind==='category'&&(state.store.categories||CATEGORIES).includes(id))))return;
   state.localRename={kind,id};render();
   document.querySelector('[data-local-rename]')?.focus();return;
 }
 if(action==='local-rename-cancel'){
   state.localRename=null;render();return;
 }
 if(action==='local-rename-save'){
   if(isCloud||!state.localRename)return;
   const {kind,id}=state.localRename;
   const value=document.querySelector('[data-local-rename]')?.value;
   try{
    const before=kind==='project'||kind==='category'?id:state.store.employees.find(e=>e.id===id)?.name;
    const next=kind==='employee'?renameLocalEmployee(state.store,id,value):
      kind==='category'?renameLocalWorkCategory(state.store,id,value.trim()):
      renameLocalProject(state.store,id,value);
    if(saveStore(next)){
     if(kind==='category'&&id!==value?.trim()){
      const target=value.trim();
      state.draft.tasks=state.draft.tasks.map(t=>t.category===id?{
       ...t,category:target,title:t.title===id?target:t.title
      }:t);
      state.templates=renameTemplatesCategory(templateStorage(),draftAccount(),id,target);
      if(state.report.filters.category===id)state.report.filters.category=target;
      if(state.dirty)scheduleQuickDraft();
     }
     if(kind==='project'&&id!==value?.trim()){
      const target=value.trim();
      state.draft.tasks=state.draft.tasks.map(t=>t.project===id?{...t,project:target}:t);
      state.templates=renameTemplatesProject(templateStorage(),draftAccount(),id,target);
      if(state.report.filters.project===id)state.report.filters.project=target;
      if(state.dirty)scheduleQuickDraft();
     }
     state.localRename=null;render();
     notify((kind==='employee'?'人員':kind==='category'?'工作類型':'專案')+'已由「'+before+'」更名為「'+value.trim()+'」');
    }
   }catch(e){notify(e.message||'更名失敗',true);}
   return;
 }

 if(action==='admin-delete-journal'){
   if(!isCloud||state.cloud.user?.role!=='admin'||state.cloud.saving||dailyActive()&&(state.dirty||state.draftOffer||attendanceState.saving))return;
   const j=state.store.journals.find(x=>x.id===button.dataset.id);
   if(!j){notify('此日誌已不存在，請重新整理',true);return;}
   const name=employeeName(j.employeeId);
   if(!await confirmLeave('請確認',`確定刪除「${name}」在 ${j.date} 的整日工作日誌（${j.tasks.length} 項）？刪除後一般使用者將無法查閱。`,'確定'))return;
   if(prompt('為避免誤刪，請輸入「刪除」確認：')!=='刪除')return;
   state.cloud.saving=true;render();
   cloudCall('wpOwnerDeleteJournal',{journalId:j.id,date:j.date,expectedRevision:j.revision,requestId:uid()})
    .then(result=>{
      if(!result?.ok)throw Error('刪除結果未確認');
      state.store={...state.store,journals:state.store.journals.filter(x=>x.id!==j.id)};
      if(state.draft?.date===j.date&&state.draft?.employeeId===j.employeeId){
        clearTimeout(draftTimer);clearQuickDraft(draftStorage(),draftAccount(),j.date,j.employeeId);state.draft=makeDraft(j.date,j.employeeId);state.dirty=false;state.draftOffer=null;state.saveRequestId=null;
      }
      cancelReportRead();selectReport.clear();state.report.payload=null;state.report.phase='idle';state.report.applied=null;
      notify('工作日誌已刪除，後端稽核紀錄仍會保留');
    }).catch(e=>notify('刪除失敗：'+e.message,true))
      .finally(()=>{state.cloud.saving=false;render();});
   return;
 }
 if(action==='report-run'){if(isCloud)loadCloudReport();else {const err=reportDateError();if(err)notify(err,true);else {render();notify('報表已更新');}}return;}
 if(action==='report-period'){cancelReportRead();selectReportPeriod(button.dataset.period);render();return;}
 if(action==='report-export-html'&&state.view==='insights'){exportReport('html');return;}
 if(action==='history-export-html'&&state.view==='history'){
  if(isCloud&&state.cloud.phase!=='ready'){notify('請先完成雲端資料同步',true);return;}
  const rows=filteredGroups().flatMap(day=>day.journals);
  const visible=isCloud&&state.cloud.user?.role!=='admin'?rows.filter(row=>row.employeeId===state.selectedPersonId):rows;
  saveJournalReport(buildReport(visible,state.store.employees),state.month);return;
 }
 if(action==='report-export-csv'){exportReport('csv');return;}
 if(action==='report-export-xlsx'){exportReport('xlsx');return;}
 if(action==='refresh-cloud'){if(attendanceState.dirty&&!attendanceState.draftStored){notify('請先儲存或捨棄出勤草稿，再重新連線',true);return;}if(!state.dirty||await requireDiscard())initCloud(state.selectedPersonId);return;}
 if(isCloud && state.cloud.saving)return;
 if(action==='navigate'){const view=button.dataset.view,keyboard=event.detail===0;if(view===state.view)return;void (async()=>{if(state.cloud.saving||state.cloud.loadingMonth||adminState.saving||attendanceState.saving)return;if((state.view==='entry'||dailyActive())&&state.dirty){if(!flushQuickDraft()){notify('草稿暫存失敗，請先儲存',true);return;}if(!await confirmLeave('尚有未儲存內容','內容已暫存，確定離開目前的填寫畫面嗎？'))return;}if(state.view==='team'&&adminState.dirty&&!await confirmLeave('尚有未儲存變更','確定離開系統設定嗎？'))return;state.dirty=false;if(view==='entry'){await openNew();}else changeView(view);if(keyboard)focusPageContent();})();return;}
 if(action==='retry-journal-month'){activateJournalPage();return;}
 if(action==='new-journal'){if(dailyEnabled()){if(!state.dirty||await requireDiscard()){state.dirty=false;dailySection='journal';changeView('attendance');}}else void openNew();return;}
 if(action==='restore-offered-draft'&&state.draftOffer){restoreQuickDraft(state.draft.date,true);render();return;}
 if(action==='discard-offered-draft'&&state.draftOffer){if(!await confirmLeave('捨棄暫存草稿','此動作不會刪除已儲存的日誌。','捨棄草稿'))return;if(!clearQuickDraft(draftStorage(),draftAccount(),state.draft.date,state.draft.employeeId)){notify('草稿清除失敗',true);return;}state.draftOffer=null;state.draftStatus='草稿已捨棄';render();return;}
 if((state.view==='entry'||dailyActive())&&state.draftOffer&&['add-task','remove-task','save-journal','discard-draft'].includes(action))return;
 if(action==='task-collapse'){setTaskCollapsed(Number(button.dataset.index),button.getAttribute('aria-expanded')==='true');return;}
 if(action==='tasks-collapse'||action==='tasks-expand'){const closed=action==='tasks-collapse';if(document.querySelector('[data-react-journal=true]')){for(const task of state.draft.tasks){if(closed)collapsedTasks.add(task.id);else collapsedTasks.delete(task.id);}mountJournalWork();}else state.draft.tasks.forEach((_,i)=>setTaskCollapsed(i,closed));return;}
 if(action==='prune-drafts'){
  if(!await confirmLeave('請確認','清除目前暫存範圍內超過讀取期限或格式異常的草稿？不影響正式紀錄與待同步請求。','確定'))return;
  const count=pruneExpiredQuickDrafts(draftStorage(),draftAccount(),draftAge());notify(count<0?'清理失敗':'已移除 '+count+' 筆超期或異常草稿',count<0);render();return;
 }
 if(action==='open-date-draft'){
  if(state.cloud.saving||state.cloud.loadingMonth||(state.dirty&&!await requireDiscard()))return;const date=button.dataset.date,person=state.selectedPersonId;
  if(!readQuickDraft(draftStorage(),draftAccount(),draftAge(),date,person)){notify('找不到可復原的草稿',true);return;}
  if(isCloud&&state.month!==date.slice(0,7)){void loadCloudMonth(date.slice(0,7),date,person);return;}
  state.draft=makeDraft(date,person);state.dirty=false;state.saveRequestId=null;restoreQuickDraft(date,true);render();return;
 }
 if(action==='discard-draft'){
  if(!await confirmLeave('捨棄暫存草稿','確定捨棄未正式儲存的內容？','捨棄草稿'))return;
  if(!clearQuickDraft(draftStorage(),draftAccount(),state.draft.date,state.draft.employeeId)){notify('草稿清除失敗，請先核對本機儲存狀態',true);return;}clearTimeout(draftTimer);
  state.draft=makeDraft(state.draft.date,state.draft.employeeId);state.dirty=false;state.saveRequestId=null;state.draftStatus='草稿已捨棄';render();return;
 }
 if(action==='add-task'){if(state.cloud.saving||state.cloud.loadingMonth)return;if(state.draft.tasks.length>=100){notify('同一天最多可填寫 100 項工作',true);return;}state.draft.tasks.push(makeItem());markDraftDirty();refreshJournalWork();const card=document.querySelector('.task-card:last-child');if(card){if(isMobileViewport()){card.classList.add('wp-new-focus');expirePageHighlight(card);}else if(!dailyActive())desktopMotion.feedback(card);if(!dailyActive())card.scrollIntoView?.({block:'center',behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});const field=(isMobileViewport()?card.querySelector('select[data-field="category"] + .wp-sheet-trigger'):null)||card.querySelector('select[data-field="category"]');field?.focus({preventScroll:true});}return;}
 if(action==='remove-task'){if(state.cloud.saving||state.cloud.loadingMonth)return;if(dailyActive()&&state.draft.editing&&state.draft.tasks.length===1){notify('最後一項工作需由管理員刪除整日紀錄，請先返回新增。',true);return;}const index=Number(button.dataset.index);if(!Number.isInteger(index)||index<0||index>=state.draft.tasks.length)return;const [removed]=state.draft.tasks.splice(index,1);collapsedTasks.delete(removed.id);if(!state.draft.tasks.length)state.draft.tasks.push(makeItem());markDraftDirty();refreshJournalWork();if(!dailyActive())desktopMotion.feedback(document.querySelector('.wp-journal-work [data-action="add-task"]'));return;}
 if(dailyActive()&&['daily-tab','daily-jump'].includes(action)){
  if(state.cloud.saving||attendanceState.saving)return;
  dailySection=button.dataset.value==='journal'?'journal':'attendance';
  // Tab switches are local view changes. Both drafts remain mounted, no fetch or scroll jump.
  for(const panel of root.querySelectorAll('[data-daily-panel]'))panel.hidden=panel.dataset.dailyPanel!==dailySection;
  for(const tab of root.querySelectorAll('[data-action="daily-tab"]')){tab.setAttribute('aria-selected',String(tab.dataset.value===dailySection));tab.tabIndex=tab.dataset.value===dailySection?0:-1;}
  if(action==='daily-jump')root.querySelector('.wp-daily-tabs')?.scrollIntoView({block:'nearest',behavior:'instant'});
  return;
 }
 if(dailyActive()&&action==='daily-view'){dailyMode=button.dataset.value==='ledger'?'ledger':'calendar';render();return;}
 if(dailyActive()&&action==='daily-retry'){const a=attendanceState;if(a.phase==='ready'&&!state.cloud.loadingMonth&&!state.cloud.saving){dailyJournalAttempt=a.month+'|'+a.employeeId;dailyReset=false;void loadCloudMonth(a.month,a.date,a.employeeId);}return;}
 if(dailyActive()&&['daily-edit-journal','daily-delete-task','daily-cancel-edit'].includes(action)){
  if(!dailyReady()||!dailyWrite()||state.cloud.saving||attendanceState.saving)return;
  if(state.draftOffer){notify('請先恢復或捨棄尚未提交的草稿。',true);return;}
  if(action==='daily-cancel-edit'){
   if(state.dirty&&!await confirmLeave('返回新增','確定捨棄本次尚未儲存的修改？','捨棄修改'))return;
   if(!clearQuickDraft(draftStorage(),draftAccount(),state.draft.date,state.draft.employeeId)){notify('草稿清除失敗，請稍後再試。',true);return;}
   clearTimeout(draftTimer);
   state.draft=makeDraft(attendanceState.date,state.selectedPersonId);state.dirty=false;state.saveRequestId=null;state.draftStatus='已返回新增';render();return;
  }
  if(state.dirty||state.draft.editing){notify('請先儲存或捨棄目前編輯內容。',true);return;}
  const existing=dailyRecord(),index=button.dataset.index===undefined?-1:Number(button.dataset.index);
  if(!existing||!Number.isInteger(index)||index < -1||index>=existing.tasks.length)return;
  if(action==='daily-delete-task'){
   if(index<0||existing.tasks.length<=1)return;
   if(!await confirmLeave('刪除工作項目','確定移除這一項工作？其餘工作與每日補充會保留。','移除'))return;
   if(!dailyReady()||!dailyWrite()||dailyRecord()!==existing||state.dirty||state.cloud.saving||attendanceState.saving)return;
  }
  state.draft=makeDraft(attendanceState.date,state.selectedPersonId,existing);state.dirty=false;state.saveRequestId=null;
  if(action==='daily-delete-task'){state.draft.tasks.splice(index,1);markDraftDirty();state.draftStatus='已移除一項：請按儲存修改，才會正式刪除。';}
  else if(index>=0){for(const t of state.draft.tasks)collapsedTasks.add(t.id);collapsedTasks.delete(state.draft.tasks[index].id);}
  render();
  if(action==='daily-edit-journal')root.querySelector('.wp-daily-compose '+(index>=0?'[data-task="'+index+'"][data-field="description"]':'h3'))?.focus({preventScroll:true});
  return;
 }
 if(action==='save-journal'){
   if(dailyActive()){
    if(!dailyReady()||!dailyWrite()||!dailyDraftMatches()||attendanceState.saving||state.draftOffer)return;
    if(!state.draft.editing&&state.draft.tasks.some(t=>!t.description.trim()&&!t.result.trim())){notify('請填寫每項工作的執行內容或成果，再儲存。',true);return;}
    const snap=JSON.stringify(state.draft);
    if(duplicateJournalTasks(state.draft,dailyRecord())&&!await confirmLeave('可能重複填寫','本日已有相同工作項目，確定要另外追加嗎？','確認追加'))return;
    if(!dailyReady()||!dailyDraftMatches()||snap!==JSON.stringify(state.draft)||state.cloud.saving)return;
   }
   if(isCloud){saveCloudJournal();return;}
   try{
    const base=state.store.mode==='demo'?{...state.store,journals:[],mode:'local'}:state.store;
    const next=saveJournal(base,prepareJournalSubmission(state.draft,journalFor(base,state.draft.date,state.draft.employeeId)));
    if(saveStore(next)){rememberDescriptions(descriptionStorage(),state.draft.employeeId,state.draft.tasks);state.draft=makeDraft(state.draft.date,state.draft.employeeId);state.dirty=false;clearTimeout(draftTimer);clearQuickDraft(draftStorage(),draftAccount(),state.draft.date,state.draft.employeeId);state.draftStatus='已存於本機 · 未同步 Drive';render();notify('工作日誌已儲存至目前瀏覽器');}
    updateDraftSummary();
   }catch(e){notify(e.message||'無法儲存日誌',true);}return;
 }
 if(action==='history-jump'){
  if(state.cloud.saving||state.cloud.loadingMonth)return;
  const date=document.querySelector('#history-jump-date')?.value;if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return;
  const month=date.slice(0,7),jump=()=>{if(state.view!=='history'||state.month!==month)return;const groups=filteredGroups();if(!groups.some(g=>g.date===date)){notify('這一天沒有符合目前篩選的紀錄',true);return;}if(!setHistoryDay(date,true))return;document.getElementById('day-'+date)?.closest('.history-record')?.scrollIntoView({block:'start',behavior:'instant'});};
  if(isCloud&&state.month!==month){void loadCloudMonth(month).then(jump);return;}if(state.month!==month){state.month=month;render();}jump();return;
 }
 if(action==='toggle-day'){const date=button.dataset.date;setHistoryDay(date,!state.expanded.has(date));return;}
 if(action==='history-detail-page'){const date=button.dataset.date;if(setHistoryDay(date,true,Number(button.dataset.page))){const target=document.getElementById('day-'+date);target?.closest('.history-record')?.scrollIntoView({block:'start',behavior:'instant'});target?.previousElementSibling?.focus({preventScroll:true});}return;}
 if(action==='edit-journal'){const record=state.store.journals.find(j=>j.id===button.dataset.id);if(record&&canEditJournal(record.employeeId))openRecord(record);return;}
 if(action==='add-category'){
  if(isCloud)return;
  try{
   const categories=addWorkCategory(state.store.categories||CATEGORIES,
     document.querySelector('#new-category')?.value);
   if(saveStore({...state.store,categories})){render();notify('已新增工作類型');}
  }catch(error){notify(error.message,true);}
  return;
 }
 if(action==='add-employee'){if(isCloud){notify('雲端員工由管理員維護',true);return;}
   const input=document.querySelector('#new-employee');const name=input?.value.trim();if(!name){notify('請輸入人員名稱',true);return;}
   if(state.store.employees.some(e=>e.name===name)){notify('人員名稱已存在',true);return;}
   if(state.store.employees.length>=200){notify('人員數量已達上限',true);return;}
   if(saveStore({...state.store,employees:[...state.store.employees,{id:uid(),name}]})){notify('已新增人員');render();}return;
 }
 if(action==='remove-employee'){if(isCloud)return;
   const id=button.dataset.id;if(state.store.employees.length<=1){notify('至少保留一位人員',true);return;}
   if(state.store.journals.some(j=>j.employeeId===id)){notify('此人員已有工作紀錄，不能直接移除',true);return;}
   if(!await confirmLeave('請確認','確定移除此人員？','確定'))return;
   if(saveStore({...state.store,employees:state.store.employees.filter(e=>e.id!==id)})){
    selectPersonId(readSelectedPerson(permanentStorage(),state.store.employees));
    state.draft=makeDraft(today,state.selectedPersonId);render();
   }return;
 }
 if(action==='add-project'){if(isCloud){notify('雲端專案由管理員維護',true);return;}
   const name=document.querySelector('#new-project')?.value.trim();if(!name){notify('請輸入專案名稱',true);return;}
   if(state.store.projects.includes(name)){notify('專案名稱已存在',true);return;}
   if(state.store.projects.length>=500){notify('專案數量已達上限',true);return;}
   if(saveStore({...state.store,projects:[...state.store.projects,name]})){notify('已新增專案');render();}return;
 }
 if(action==='remove-project'){if(isCloud)return;
   const name=button.dataset.id;if(!await confirmLeave('請確認',`確定從選單移除「${name}」？既有紀錄不會刪除。`,'確定'))return;
   if(saveStore({...state.store,projects:state.store.projects.filter(p=>p!==name)})){render();}return;
 }
 if(action==='export-migration'){
  if(isCloud)return;
  try{const pack=buildLocalMigrationPackage(permanentStorage());if(!await confirmLeave('下載移轉封包','將下載 '+pack.counts.journals+' 筆日誌、'+pack.counts.attendance+' 筆出勤（'+pack.warnings.length+' 項待核對）。包含公司資料，請保存至私人位置；不會自動上傳。','下載'))return;
   download('WorkPulse-local-migration-'+today+'.json',JSON.stringify(pack,null,2),'application/json');notify('移轉封包已開始下載，尚未寫入 Google Drive。');}
  catch(e){notify('移轉封包未建立：'+e.message,true);}return;
 }
 if(action==='export-json'){downloadBackup();notify('JSON 備份已開始下載');return;}
 if(action==='export-csv'){download(`WorkPulse-journal-${today}.csv`,csvExport(state.store),'text/csv;charset=utf-8');notify('CSV 報表已開始下載');return;}
 if(action==='import-json'){if(isCloud)return;document.querySelector('#import-file')?.click();return;}
 if(action==='reset-data'){if(isCloud)return;
   if(!await confirmLeave('請確認','確定清除目前瀏覽器中的所有 WorkPulse 工作日誌？此操作無法復原，建議先匯出備份。','確定'))return;
   if(saveStore(emptyState())){clearQuickDraft(draftStorage(),draftAccount());selectPersonId(readSelectedPerson(permanentStorage(),state.store.employees));state.draft=makeDraft(today,state.selectedPersonId);state.dirty=false;render();notify('本機資料已清空');}return;
 }
});
function updateDispatchInput(el){
 if(dispatchCapture||dispatchStorage.busy||dispatchMembers.busy||!companyPreviewAllowed())return;
 if(!dispatchCanWrite()){if(el.matches('[data-brief-field="date"]')&&briefWeekday(el.value)&&el.value!==dispatchDraft.date){dispatchDraft=createDailyBrief(el.value);dispatchStorage.saved=null;dispatchDirty=false;render();}return;}
 if(el.matches('[data-brief-member-field]')){const d=dispatchMembers.edit,k=el.dataset.briefMemberField;if(d&&['email','role'].includes(k)&&d[k]!==el.value){d[k]=el.value;dispatchMembers.pending=null;}return;}
 if(el.matches('[data-brief-roster-field]')){
  if(dispatchRoster.busy||!dispatchRoster.edit)return;
  const key=el.dataset.briefRosterField;
  if(key==='name'||key==='active'){const value=key==='name'?el.value:el.value==='true';if(dispatchRoster.edit[key]!==value){dispatchRoster.edit[key]=value;dispatchRoster.pending=null;}}
  return;
 }
 if(!el.matches('[data-brief-field]'))return;
 const next=updateDailyBrief(dispatchDraft,el.dataset.briefField,el.value,Number(el.dataset.index));
 if(next===dispatchDraft)return;
 dispatchDraft=next;dispatchDirty=true;dispatchError='';
 const message=root.querySelector('#wp-brief-error');if(message)message.textContent='';
 if(el.dataset.briefField==='date'){const weekday=root.querySelector('#wp-brief-weekday');if(weekday)weekday.textContent=briefWeekday(dispatchDraft.date)||'—';}
}
root.addEventListener('input',event=>{
 const el=event.target;
 if(state.view==='dispatch'){updateDispatchInput(el);return;}
 if(offlineVaultStatus().busy)return;
 if(el.matches('[data-admin-field]')){updateAdminDraft(el.dataset.adminField,el.value);return;}
 if(el.matches('[data-task]')){
  if(state.draftOffer||state.cloud.saving)return;
  const t=state.draft.tasks[Number(el.dataset.task)];if(!t)return;
  if(el.dataset.field==='category'&&(!t.title||t.title===t.category))t.title=el.value;
  t[el.dataset.field]=el.dataset.field==='hours'?Number(el.value):el.value;
  markDraftDirty();updateDraftSummary();updateTaskPreview(Number(el.dataset.task));
  if(el.dataset.field==='description')updateDescriptionSuggestions(el);
  return;
 }
 if(el.matches('[data-draft]')){if(state.draftOffer||state.cloud.saving)return;state.draft[el.dataset.draft]=el.value;markDraftDirty();return;}
 if(el.matches('[data-filter="query"]')){state.filters.query=el.value;clearTimeout(historyQueryTimer);historyQueryTimer=setTimeout(()=>{historyQueryTimer=null;if(state.view==='history')refreshHistoryResults();},180);return;}
});
root.addEventListener('change',async event=>{
 const el=event.target;
 if(dailyActive()&&el.matches('[data-daily-filter]')){dailyFilter=el.value==='incomplete'?'incomplete':'all';render();return;}
 if(state.view==='dispatch'){
  if(el.matches('[data-brief-person]')&&!dispatchCapture&&!dispatchStorage.busy&&companyPreviewAllowed()&&dispatchCanWrite()){
   const i=Number(el.dataset.briefPerson),task=dispatchDraft.tasks[i];
   if(task){const value=appendRosterPerson(task.people,el.value,dispatchRoster.data);if(value!==task.people){dispatchDraft=updateDailyBrief(dispatchDraft,'people',value,i);dispatchDirty=true;const target=root.querySelector('[data-brief-field="people"][data-index="'+i+'"]');if(target)target.value=value;}}
   el.value='';return;
  }
  updateDispatchInput(el);return;
 }
 if(el.matches('[data-design-project]')){if(state.view==='design'&&designAllowed()&&!designPage.busy()){designPage.selectProject(el.value);render();}return;}
 if(el.matches('[data-access-admin-person]')){if(isUnifiedPortal&&isOwnerPortal&&state.cloud.user?.role==='admin'&&state.view==='team'){selectAccessAdminPerson(el.value);render();}return;}
 if(el.matches('[data-admin-field]')){updateAdminDraft(el.dataset.adminField,el.value);return;}
 if(el.matches('[data-report-filter]')){
  if(el.dataset.reportFilter==='employeeId'&&el.value!=='all'&&
     !changeSelectedPerson(el.value,{fromReportFilter:true})){render();return;}
  cancelReportRead();state.report.filters[el.dataset.reportFilter]=el.value;render();return;
 }
 if(el.matches('[data-identity]')){
   const field=el.dataset.identity;const value=el.value;
   if(field==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(value)){el.value=state.draft.date;return;}
   if(state.dirty&&!await requireDiscard()){el.value=state.draft[field];return;}
   const date=field==='date'?value:state.draft.date;const employee=field==='employeeId'?value:state.draft.employeeId;
   if(wpFixedGuest()&&employee!==state.selectedPersonId){render();return;}
   state.saveRequestId=null;
   if(isCloud && date.slice(0,7)!==state.month){loadCloudMonth(date.slice(0,7),date,employee);return;}
   if(field==='employeeId')selectPersonId(employee);
   state.draft=makeDraft(date,employee);state.dirty=false;restoreQuickDraft(date);render();return;
 }
 if(el.matches('[data-filter]')){
  if(el.dataset.filter==='employee'&&el.value!=='all'&&
     !changeSelectedPerson(el.value)){render();return;}
  state.filters[el.dataset.filter]=el.value;
  if(state.view==='history'&&el.dataset.filter==='status'&&document.querySelector('[data-react-history=true]')){clearTimeout(historyQueryTimer);historyQueryTimer=null;refreshHistoryResults();return;}
  render();return;
 }
 if(el.matches('[data-month]')){const month=el.value||currentMonth();if(isCloud){loadCloudMonth(month);return;}state.month=month;render();return;}
});
window.addEventListener('keydown',event=>{
 if((event.ctrlKey||event.metaKey)&&state.view==='entry'&&!event.altKey){
  if(event.key.toLowerCase()==='s'){event.preventDefault();document.querySelector('[data-action="save-journal"]')?.click();return;}
  if(event.key==='Enter'){event.preventDefault();document.querySelector('[data-action="add-task"]')?.click();return;}
 }
});
root.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&event.target.matches('#new-employee')){event.preventDefault();document.querySelector('[data-action="add-employee"]')?.click();}
 if(event.key==='Enter'&&event.target.matches('#new-project')){event.preventDefault();document.querySelector('[data-action="add-project"]')?.click();}
 if(event.key==='Enter'&&event.target.matches('#new-category')){event.preventDefault();document.querySelector('[data-action="add-category"]')?.click();}
 if(event.target.matches('[data-local-rename]')){
  if(event.key==='Enter'){event.preventDefault();document.querySelector('[data-action="local-rename-save"]')?.click();}
  if(event.key==='Escape'){event.preventDefault();document.querySelector('[data-action="local-rename-cancel"]')?.click();}
 }
});
root.addEventListener('change',async event=>{
 if(event.target.id==='migration-review-file'||event.target.matches?.('[data-migration-field]')){
  if(!isOwnerPortal||state.cloud.user?.role!=='admin'||migrationReviewState.busy)return;
  if(event.target.id==='migration-review-file'){const file=event.target.files?.[0];if(!file)return;const promise=loadMigrationReview(file);render();await promise;render();}
  else{setMigrationReviewField(event.target.dataset.migrationField,event.target.value,event.target.dataset.sourceId);render();}return;
 }
 if(event.target.id!=='import-file')return;
 const file=event.target.files?.[0];if(!file)return;
 try{
   if(file.size>10_000_000)throw Error('備份檔案超過 10 MB 上限');
   const payload=validateState(JSON.parse(await file.text()));
   if(!await confirmLeave('匯入備份',`匯入將取代目前所有本機紀錄（${payload.journals.length} 筆日誌），確定繼續？`,'確定匯入'))return;
   if(saveStore(payload)){selectPersonId(readSelectedPerson(permanentStorage(),state.store.employees));state.draft=makeDraft(today,state.selectedPersonId);state.dirty=false;state.filters={query:'',employee:state.selectedPersonId,status:'all'};render();notify('備份資料匯入成功');}
 }catch(e){notify(`匯入失敗：${e.message}`,true);}finally{event.target.value='';}
});
window.addEventListener('hashchange',()=>{if(isUnifiedPortal&&wpAccess.phase!=='ready')return;const view=workspaceView(fromHash());if(view!==state.view){if(companySwitchBlocked(view)){location.hash='/'+state.view;return;}if(!visibleNav().some(n=>n.id===view)||!allowedMobileView(view)){changeView('overview');return;}if(state.cloud.saving||state.cloud.loadingMonth||adminState.saving||attendanceState.saving||(state.dirty&&!flushQuickDraft())){location.hash='/'+state.view;return;}if(view==='entry'){state.dirty=false;void openNew();return;}state.dirty=false;if(view==='attendance'){dailyReset=true;dailyJournalAttempt='';}state.view=view;render();if(view==='team'&&adminState.phase==='idle')refreshTeam();if(view==='attendance')activateAttendancePage();activateJournalPage();if(view==='design')activateDesignPage();if(view==='insights'&&isCloud&&state.cloud.phase==='ready'&&state.report.phase==='idle')loadCloudReport();}});
document.addEventListener('workpulse:select-person',event=>{
 if(!changeSelectedPerson(event.detail?.id,{fromAttendance:true}))event.preventDefault();
});
document.addEventListener('click',event=>{
 desktopMotion.ripple(event);
 if(event.target.closest?.('.wp-person-picker'))return;
 const menu=document.querySelector('.wp-person-menu:not([hidden])');
 if(menu){
  menu.hidden=true;desktopMotion.clearFeedback();
  menu.closest('.wp-person-picker')?.querySelector('[data-action="person-menu"]')
   ?.setAttribute('aria-expanded','false');
 }
});
root.addEventListener('change',event=>{
 const node=event.target;
 if(node.matches?.('[data-field="description"][data-task]')){
  const entry=state.draft.tasks[Number(node.dataset.task)];
  if(entry)rememberDescriptions(descriptionStorage(),state.selectedPersonId,[entry]);
 }
});
// 美工拖曳僅建立待確認排序，實際變更由伺服器交易確認。
root.addEventListener('dragstart',event=>{
 const row=event.target.closest?.('[data-design-task-id][draggable=true]');
 if(state.view!=='design'||!designAllowed()||!designPage.canPrepare()||!row||!event.dataTransfer)return;
 event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('application/x-workpulse-design-task',JSON.stringify({projectId:row.dataset.designProjectId,id:row.dataset.designTaskId}));
});
root.addEventListener('dragover',event=>{
 if(state.view==='design'&&designAllowed()&&designPage.canPrepare()&&event.target.closest?.('[data-design-task-id]')&&Array.from(event.dataTransfer?.types||[]).includes('application/x-workpulse-design-task'))event.preventDefault();
});
root.addEventListener('drop',async event=>{
 const row=event.target.closest?.('[data-design-task-id]');
 if(!row||state.view!=='design'||!designAllowed()||!designPage.canPrepare()||!event.dataTransfer)return;
 const raw=event.dataTransfer.getData('application/x-workpulse-design-task');if(!raw)return;event.preventDefault();
 try{
  const source=JSON.parse(raw);if(source.projectId!==row.dataset.designProjectId||source.id===row.dataset.designTaskId)return;
  const command=designPage.formCommand('task.reorder',{projectId:source.projectId,id:source.id,targetId:row.dataset.designTaskId});
  const pending=designPage.prepare(command);render();await pending;if(state.view==='design'&&designAllowed())render();
 }catch(e){notify(e.message,true);}
});
root.addEventListener('focusin',event=>{
 if(event.target.matches?.('[data-field="description"][data-task]'))
  updateDescriptionSuggestions(event.target);
});
document.addEventListener('copy',event=>{
 if(event.target.closest?.('input,textarea,[contenteditable="true"]'))return;
 event.preventDefault();
});
window.addEventListener('online',updateFieldRecovery);
window.addEventListener('offline',updateFieldRecovery);
document.addEventListener('workpulse:field-recovery',updateFieldRecovery);
document.addEventListener('workpulse:offline-vault',updateFieldRecovery);
window.addEventListener('pagehide',()=>{desktopMotion.suspend();clearPageHighlights();if(state.dirty)flushQuickDraft();disposeMobileWorkflow();});
window.addEventListener('pageshow',()=>{if(document.visibilityState!=='hidden')desktopMotion.resume();initMobileWorkflow();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){desktopMotion.suspend();clearPageHighlights();if(state.dirty)flushQuickDraft();releaseMobileView();}else{desktopMotion.resume();if(wpAccess.session)scheduleAccessExpiry();updateFieldRecovery();syncMobileDock();}});
window.addEventListener('beforeunload',event=>{if(state.dirty)flushQuickDraft();if(dispatchMembers.busy||dispatchMembers.edit||dispatchStorage.busy||dispatchStorage.pending||dispatchRoster.busy||dispatchDirty||state.dirty||adminState.dirty||attendanceState.scheduleDirty||(attendanceState.dirty&&!attendanceState.draftStored)||!fieldRecoveryDurable()){event.preventDefault();event.returnValue='';}});
initMobileWorkflow();initPwa(isCloud);
installViewportMotion({onScan:syncFormalSelection,onPause:clearFormalSelection});
render();
 const overviewMedia=window.matchMedia?.('(max-width:900px)');overviewMedia?.addEventListener?.('change',()=>{desktopMotion.clear();if(state.view==='overview'){if(workspaceView('overview')==='insights')changeView('insights');else render();}else if(window.WorkPulseReact?.mountNavigation&&root.querySelector('.nav-list')&&root.querySelector('.mobile-nav')){window.WorkPulseReact.mountNavigation(root.querySelector('.nav-list'),root.querySelector('.mobile-nav'),{desktop:workspaceMenu(desktopNav(),state.view),mobile:workspaceMenu(mobileNav(),state.view),view:activeNavigationView(),mobileView:activeNavigationView()});}});
if(isCloud)startCloudAccess();
else activateAttendancePage();

// 離開頁面或切到背景即移除管理員配對碼；不寫入本機儲存。
window.addEventListener('pagehide',clearAccessAdminCode);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearAccessAdminCode();});
