import {categoryCatalog,activeCatalogNames,editCategoryCatalog} from '../journals/categories.js';
import {mobileSkeleton} from '../../app/mobile-workflow.js';
import { cloudCall } from '../../services/cloud.js';
import {validEmploymentDate,annualLeaveAdminLabel,annualLeaveReference,annualLeaveUsageReference} from '../attendance/annual-leave.js';
import { esc, uid, download, localISODate } from '../../shared/utils.js';
import { icon } from '../../shared/icons.js';
import {addWorkCategory,renameWorkCategory} from '../journals/categories.js';

export const adminState={phase:'idle',data:null,tab:'employees',draft:null,dirty:false,saving:false,error:'',requestId:null};
export const deploymentCheckState={busy:false,data:null,error:''};
const wpDeploymentLabels={domainMode:'公司存取驗證',dataFolder:'日常資料夾',controller:'控制試算表',headers:'控制表結構',monthIndex:'分月索引',backupFolder:'獨立備份資料夾',backupRegistration:'備份觸發器與執行紀錄'};
export async function loadDeploymentCheck(){
 const a=deploymentCheckState;if(a.busy)return;a.busy=true;a.error='';a.data=null;
 try{const d=await cloudCall('workPulseDeploymentCheck');if(d?.readOnly!==true||d.productionVerified!==false||typeof d.configurationPassed!=='boolean'||!Array.isArray(d.checks)||!d.checks.length||d.checks.some(x=>typeof x.key!=='string'||typeof x.ok!=='boolean'||typeof x.detail!=='string'))throw Error('部署檢查回應格式異常，請確認私人發布包版本');a.data=d;}
 catch(e){a.error=e.message||'部署檢查失敗';}finally{a.busy=false;}
}
export function renderDeploymentCheck(){
 const a=deploymentCheckState,d=a.data;
 return '<section class="soft-card card-pad-lg section-space wp-deployment-check"><div class="card-head"><div><h2 class="card-title">正式部署準備度</h2><p class="card-sub">資料持有者專用唯讀檢查；不會建立檔案、修改權限或啟用排程。</p></div><button type="button" class="soft-button" data-action="deployment-check" '+(a.busy?'disabled':'')+'>'+(a.busy?'檢查中…':'執行檢查')+'</button></div>'+
 (a.error?'<p role="alert" class="small">'+esc(a.error)+'</p>':'')+
 (d?'<p role="status"><strong>'+ (d.configurationPassed?'設定檢查通過':'仍有設定需要處理')+'</strong> · '+d.checks.filter(x=>x.ok).length+'/'+d.checks.length+' 項 · '+esc(d.checkedAt||'')+'</p><div class="maintenance-list">'+d.checks.map(x=>'<div><strong>'+esc(wpDeploymentLabels[x.key]||x.key)+' · '+(x.ok?'通過':'待處理')+'</strong><span>'+esc(x.detail)+'</span></div>').join('')+'</div>':'')+
 (d?.checks.some(x=>!x.ok&&['dataFolder','controller'].includes(x.key))?'<div class="notice" data-wp-drive-authorization><div><strong>請核對 Drive 授權與檔案擁有權</strong><p>使用資料持有者帳號，在 Apps Script 編輯器選擇 workPulseInitializationCheck，按執行並依 Google 提示授權；此函式為唯讀檢查。若沒有授權提示，請確認已選取正確專案及帳號，並檢查資料夾和控制試算表的擁有權與私人存取設定。確認後回到此頁重新執行檢查。</p><p>不要執行 workPulseInitialize、重新初始化資料庫、開放公開分享或停用安全檢查。</p></div></div>':'')+
 '<div class="notice"><div><strong>正式營運尚須人工驗收</strong><p>正式專案屬性正確、實際登入與外部帳號拒絕、個別員工存取需求、跨裝置寫入、實際備份還原、手機及 Excel 驗收。即使設定全部通過，仍不代表正式上線。</p></div></div></section>';
}
export const integrityState={busy:false,data:null,error:'',month:''};
const wpIntegrityLabels={'record-id':'紀錄 ID 缺漏或重複','record-revision':'紀錄版本異常','record-date':'日期與月份不符','unknown-employee':'人員不存在','duplicate-person-date':'同人同日重複','task-reference':'工作明細關聯或版本異常','task-position':'工作明細排序異常','current-tasks':'目前版本明細缺漏','request-id':'請求 ID 缺漏或重複','request-reference':'儲存請求關聯異常','current-request':'目前版本缺少相符請求','deleted-reference':'刪除稽核找不到日誌'};
export async function loadMonthIntegrity(month){const a=integrityState;if(a.busy)return;a.month=month;a.busy=true;a.error='';a.data=null;try{const d=await cloudCall('wpOwnerMonthIntegrity',{month});if(d?.readOnly!==true||d.productionVerified!==false||d.month!==month||!['not-found','passed','issues'].includes(d.status)||!Array.isArray(d.issues)||!d.counts||d.issues.some(x=>typeof x.code!=='string'||!Number.isSafeInteger(x.count)||!Array.isArray(x.examples)))throw Error('完整性檢查回應異常');a.data=d;}catch(e){a.error=e.message||'檢查失敗';}finally{a.busy=false;}}
export function renderMonthIntegrity(month){const a=integrityState,d=a.data;return '<section class="soft-card card-pad-lg section-space wp-deployment-check"><h2 class="card-title">分月資料完整性驗收</h2><p class="card-sub">資料持有者唯讀核對，每次一個月份；不會修復或覆寫。請於停寫並確認無進行中寫入時檢查。</p><div class="form-fields"><label class="form-group"><span class="field-label">驗收月份</span><input type="month" class="input" id="integrity-month" value="'+esc(a.month||month)+'" '+(a.busy?'disabled':'')+'></label><div class="form-group"><span class="field-label">操作</span><button type="button" class="soft-button" data-action="integrity-check" '+(a.busy?'disabled':'')+'>'+(a.busy?'檢查中…':'唯讀檢查')+'</button></div></div>'+(a.error?'<p role="alert">'+esc(a.error)+'</p>':'')+(d?'<p role="status"><strong>'+esc(d.month)+' · '+(d.status==='passed'?'本次檢查未發現異常':d.status==='not-found'?'尚無月份檔案（未驗收）':'發現待核對項目')+'</strong></p><div class="maintenance-list">'+Object.entries(d.counts).map(([k,v])=>'<div><strong>'+esc(k)+'</strong><span>'+esc(v)+'</span></div>').join('')+d.issues.map(x=>'<div><strong>'+esc(wpIntegrityLabels[x.code]||x.code)+' · '+esc(x.count)+' 筆</strong><span>'+esc(x.examples.map(y=>y.sheet+' 第 '+y.row+' 列').join('；'))+'</span></div>').join('')+'</div><button type="button" class="soft-button" data-action="integrity-download">下載唯讀檢查紀錄</button>':'')+'<p class="small muted">僅抽取計數與列位置，無工作內容或員工姓名；本次檢查不等同完整正式驗收。</p></section>';}
export function downloadMonthIntegrity(){if(!integrityState.busy&&integrityState.data)download('WorkPulse-integrity-'+integrityState.data.month+'.json',JSON.stringify(integrityState.data,null,2));}
export const maintenanceState={month:'',data:null,error:'',backup:null,backupRequest:null,backupTarget:'',busy:false,recovery:null};
let adminRead=null,annualUsageRead=null;
export const annualUsageState={busy:false,data:null,error:'',confirmed:false};
function resetAnnualUsage(){annualUsageRead?.abort();annualUsageRead=null;Object.assign(annualUsageState,{busy:false,data:null,error:'',confirmed:false});}
export function cancelAdminRead(){
 resetAccessAdmin();
 resetAnnualUsage();
 if(!adminRead)return;
 const pending=adminRead;adminRead=null;
 adminState.phase='idle';pending.abort();
}
export async function loadAdmin(){
 if(adminState.phase==='loading')return false;
 const controller=new AbortController();adminRead=controller;
 adminState.phase='loading';adminState.error='';
 try{
  const data=await cloudCall('wpOwnerBootstrap',undefined,{signal:controller.signal});
  if(adminRead!==controller)return false;
  if(!data||!Array.isArray(data.employees)||!Array.isArray(data.projects)||!Array.isArray(data.categories))
   throw Error('管理名單格式錯誤，請確認管理員 Apps Script 已更新');
  adminState.data=data;adminState.phase='ready';return true;
 }catch(e){if(adminRead!==controller)return false;adminState.phase='error';adminState.error=e.message||'管理權限驗證失敗';return true;}
 finally{if(adminRead===controller)adminRead=null;}
}
export function adminRows(kind){
 if(!['categories','categoryGroups'].includes(kind))return adminState.data?.[kind]||[];
 const catalog=categoryCatalog(adminState.data?.categories,adminState.data?.categoryCatalog);
 return (kind==='categories'?catalog.entries:catalog.groups).map(row=>({...row,id:row.name,groupDisabled:!!row.group&&catalog.groups.some(g=>g.name===row.group&&!g.active)}));
}
export function setAdminTab(kind){
 if(!['employees','projects','categories','categoryGroups'].includes(kind))return;
 adminState.tab=kind;resetAdminEditor();
}
export function editAdmin(kind,id=''){
 resetAnnualUsage();
 if(!['employees','projects','categories','categoryGroups'].includes(kind)||!adminState.data)return;
 const grouped=['categories','categoryGroups'].includes(kind);
 const catalog=grouped?categoryCatalog(adminState.data.categories,adminState.data.categoryCatalog):null;
 const rows=grouped?(kind==='categories'?catalog.entries:catalog.groups):adminState.data[kind]||[];
 const record=grouped?rows.find(row=>row.name===id):rows.find(row=>row.id===id);
 if(id&&!record)return;
 adminState.tab=kind;
 adminState.draft=grouped?{kind,id:id||'',name:record?.name||'',active:record?.active??true,description:record?.description||'',group:record?.group||'',groups:catalog.groups,order:record?rows.indexOf(record)+1:rows.length+1,orderMax:rows.length+(record?0:1),revision:adminState.data.categoryRevision||0}:record?{...record,kind}:{id:'',name:'',active:true,revision:0,kind,canExportExcel:false};
 if(kind==='employees')adminState.draft.employmentSupported=adminState.data.employmentProfileVersion===1;
 adminState.dirty=false;adminState.requestId=null;
}
export function updateAdminDraft(field,value){
 if(!adminState.draft||!['name','active','canExportExcel','hireDate','continuousFullTimeConfirmed','description','group','order'].includes(field)||(['canExportExcel','hireDate','continuousFullTimeConfirmed'].includes(field)&&adminState.draft.kind!=='employees'))return;
 if(['hireDate','continuousFullTimeConfirmed'].includes(field)&&(!adminState.draft.employmentSupported||adminState.draft.employmentProfileIssue))return;
 resetAnnualUsage();
 adminState.draft[field]=['name','hireDate','description','group','order'].includes(field)?value:value==='true';
 adminState.dirty=true;adminState.requestId=null;
}
export function resetAdminEditor(){
 resetAnnualUsage();
 adminState.draft=null;adminState.dirty=false;adminState.requestId=null;
}
export async function loadAnnualUsage(){
 const d=adminState.draft,a=annualUsageState;
 if(!d?.id||d.kind!=='employees'||adminState.dirty||a.busy||adminState.saving||d.employmentProfileIssue)return false;
 const grant=annualLeaveReference(d.hireDate,localISODate(),{continuousFullTimeConfirmed:d.continuousFullTimeConfirmed===true});
 if(grant.status!=='reference'){a.error=grant.reason;return true;}
 resetAnnualUsage();const controller=new AbortController();annualUsageRead=controller;a.busy=true;
 try{
  const data=await cloudCall('wpOwnerAnnualLeaveUsage',{employeeId:d.id,expectedRevision:d.revision,startDate:grant.periodStart,endDate:grant.asOf},{signal:controller.signal});
  if(annualUsageRead!==controller)return false;
  if(data?.readOnly!==true||data.employeeId!==d.id||data.revision!==d.revision||data.startDate!==grant.periodStart||data.endDate!==grant.asOf||!Number.isSafeInteger(data.recordedMinutes)||data.recordedMinutes<0||!Array.isArray(data.entries)||!Array.isArray(data.missingMonths)||!Array.isArray(data.issues))throw Error('特休查詢回應異常，請更新管理員發布包');
  a.data={grant,usage:data};return true;
 }catch(e){if(annualUsageRead!==controller)return false;a.error=e.message||'查詢失敗';return true;}
 finally{if(annualUsageRead===controller){annualUsageRead=null;a.busy=false;}}
}
export function confirmAnnualUsage(){
 if(annualUsageState.data&&!adminState.dirty&&!adminState.saving)annualUsageState.confirmed=true;
}
function renderAnnualUsage(){
 const d=adminState.draft,a=annualUsageState;if(d?.kind!=='employees'||!d.id)return '';
 const data=a.data,usage=data?.usage,calc=data?annualLeaveUsageReference(data.grant,usage,{completeEightHourNoCarryoverConfirmed:a.confirmed}):null;
 return '<section class="soft-card card-pad-lg section-space"><div class="card-head"><div><h2 class="card-title">特休使用量與本期額度</h2><p class="card-sub">唯讀重算已登記紀錄，非永久帳本；修改出勤後請重新查詢。</p></div><button class="soft-button" data-action="annual-usage-read" '+(a.busy||adminState.dirty||adminState.saving?'disabled':'')+'>'+(a.busy?'讀取中…':'查詢本期')+'</button></div>'+
 (a.error?'<p role="alert">'+esc(a.error)+'</p>':'')+
 (data?'<p>'+esc(data.grant.periodStart)+' ～ '+esc(data.grant.asOf)+' · 本期法定 '+data.grant.days+' 日</p><p>已登記特休：'+(usage.recordedMinutes/60).toLocaleString()+' 小時</p><p>本期參考剩餘：'+(calc.remainingMinutes===null?'待核對':(calc.remainingMinutes/60).toLocaleString()+' 小時（'+calc.remainingDays.toLocaleString(undefined,{maximumFractionDigits:3})+' 日）')+'</p>'+
 (usage.missingMonths.length?'<p>缺少月份：'+esc(usage.missingMonths.join('、'))+'</p>':'')+(usage.issues.length?'<p role="alert">'+esc(usage.issues.join('；'))+'</p>':'')+
 (!usage.missingMonths.length&&!usage.issues.length&&!a.confirmed?'<button class="soft-button" data-action="annual-usage-confirm">確認完整紀錄、每日8小時且無遞延</button>':'')+
 (calc.status==='over-grant'?'<p role="alert">已登記時數超過本期法定額度，須核對，不自動扣薪。</p>':'')+
 '<details><summary>已登記明細（'+usage.entries.length+' 筆）</summary>'+usage.entries.map(r=>'<p>'+esc(r.date)+' · '+esc(String(r.minutes))+' 分鐘</p>').join('')+'</details>':'')+
 '<p class="small muted">前期未休、遞延、折現、部分工時另核；不自動歸零或扣薪。未確認完整資料不顯示餘額。</p></section>';
}
export function renderTeam(user){
 if(user?.role!=='admin')
  return '<section class="soft-card card-pad-lg">管理員權限驗證失敗，不能維護人員或專案。</section>';
 if(adminState.phase==='idle'||adminState.phase==='loading')
  return mobileSkeleton('正在讀取人員與設定…');
 if(adminState.phase==='error')
  return `<section class="soft-card card-pad-lg" role="alert"><h2 class="card-title">無法讀取管理資料</h2><p>${esc(adminState.error)}</p><button class="soft-button" data-action="admin-refresh">重新驗證</button></section>`;
 const kind=adminState.tab;
 const isProject=kind==='projects';
 const isGroup=kind==='categoryGroups',isCategory=kind==='categories',isCatalog=isCategory||isGroup;
 const rows=adminRows(kind),d=adminState.draft;
 const typeLabel=isGroup?'類型群組':isCategory?'工作類型':isProject?'專案':'使用者';
 const tabs='<div class="team-tabs row section-space" role="group" aria-label="管理資料類別">'+
  '<button class="soft-button sm '+(kind==='employees'?'active':'')+'" data-action="admin-tab" data-kind="employees" aria-pressed="'+(kind==='employees')+'">使用者</button>'+
  '<button class="soft-button sm '+(isProject?'active':'')+'" data-action="admin-tab" data-kind="projects" aria-pressed="'+isProject+'">專案清單</button>'+
  '<button class="soft-button sm '+(isCategory?'active':'')+'" data-action="admin-tab" data-kind="categories" aria-pressed="'+isCategory+'">工作類型</button><button class="soft-button sm '+(isGroup?'active':'')+'" data-action="admin-tab" data-kind="categoryGroups" aria-pressed="'+isGroup+'">類型群組</button></div>';
 return `<section class="soft-card card-pad-lg">
  <div class="card-head"><div><h2 class="card-title">管理員控制台</h2>
  <p class="card-sub">使用者姓名、專案清單與工作類型可由管理員新增及編輯。</p></div>
  <button class="soft-button sm" data-action="admin-refresh">${icon('arrowRight',15)} 同步</button></div>
  <div class="notice">${icon('shield',18)}<div>員工 ID 不變，舊工作紀錄保留原始專案／類型名稱，避免更改歷史資料。</div></div>
  ${tabs}
  <div class="row-between section-space"><span class="small muted">目前 ${rows.filter(row=>row.active&&!row.groupDisabled).length} 個${isCategory?'可用':'啟用'}${typeLabel}</span>
  <button class="soft-button primary sm" data-action="admin-new" data-kind="${kind}">${icon('plus',16)} 新增${typeLabel}</button></div>
  ${typeof window!=='undefined'&&window.WorkPulseReact?.mountAdmin?'<div data-wp-admin-list></div>':`<div class="team-list">${rows.map(row=>`<div class="team-member">
   <div class="team-member-main"><span class="team-initial">${esc(row.name.slice(0,1)||'—')}</span>
    <div class="team-member-label"><div>${esc(row.name)}</div>
     <span class="small muted">${isCatalog?esc(row.group||'')+' '+(row.active?'使用中':'已停用')+(row.description?' · '+esc(row.description):''):row.active?(isProject?'可選專案':'可填寫工作日誌'):'已停用'}${!isProject&&!isCatalog?' · Excel '+(row.canExportExcel===true?'可匯出':'不可匯出')+' · '+esc(annualLeaveAdminLabel(row,localISODate())):''}</span>
    </div></div>
   <button class="soft-button sm" data-action="admin-edit" data-kind="${kind}" data-id="${esc(row.id)}">${icon('edit',15)} 編輯</button>
  </div>`).join('')}</div>`}</section>
  ${d&&d.kind===kind?(typeof window!=='undefined'&&window.WorkPulseReact?.mountAdminEditor?'<div data-wp-admin-editor></div>':`<section class="soft-card card-pad-lg section-space"><div class="card-head">
   <h2 class="card-title">${d.id?'編輯':'新增'}${typeLabel}</h2>
   <button class="soft-button ghost sm" data-action="admin-cancel">取消</button></div>
   <div class="form-fields"><label class="form-group"><span class="field-label">${typeLabel}名稱 *</span>
    <input class="input" data-admin-field="name" maxlength="${isProject?100:80}"
      value="${esc(d.name)}" placeholder="輸入${typeLabel}名稱" /></label>
    ${`<label class="form-group"><span class="field-label">狀態</span>
    <select class="input" data-admin-field="active">
     <option value="true" ${d.active?'selected':''}>使用中</option>
     <option value="false" ${d.active?'':'selected'}>停用（保留歷史紀錄）</option>
    </select></label>`}${isCatalog?`<label class="form-group"><span class="field-label">排序位置</span><input type="number" min="1" max="${d.orderMax}" class="input" data-admin-field="order" value="${d.order}"></label>${isCategory?`<label class="form-group"><span class="field-label">群組</span><select class="input" data-admin-field="group"><option value="">未分組</option>${d.groups.map(g=>`<option value="${esc(g.name)}" ${g.name===d.group?'selected':''}>${esc(g.name)}</option>`).join('')}</select></label><label class="form-group full"><span class="field-label">適用工作內容（選填）</span><textarea class="input" maxlength="300" data-admin-field="description">${esc(d.description)}</textarea></label>`:''}`:''}${!isCatalog&&!isProject?`<label class="form-group"><span class="field-label">到職日期</span><input type="date" class="input" data-admin-field="hireDate" value="${esc(d.hireDate||'')}" ${!d.employmentSupported||d.employmentProfileIssue?'disabled':''}/><span class="small muted">留白表示未設定；儲存後在人員清單顯示本期法定特休。</span></label><label class="form-group"><span class="field-label">特休年資適用條件</span><select class="input" data-admin-field="continuousFullTimeConfirmed" ${!d.employmentSupported||d.employmentProfileIssue?'disabled':''}><option value="false" ${d.continuousFullTimeConfirmed!==true?'selected':''}>待核對／其他情形</option><option value="true" ${d.continuousFullTimeConfirmed===true?'selected':''}>連續年資、一般全時、週年制</option></select><span class="small muted">${d.employmentProfileIssue?'到職資料異常，請先核對 Meta。':!d.employmentSupported?'請更新管理員 GAS 發布包。':'本期法定額度不等於剩餘特休。'}</span></label><label class="form-group"><span class="field-label">Excel 匯出權限</span><select class="input" data-admin-field="canExportExcel"><option value="false" ${d.canExportExcel!==true?'selected':''}>不允許匯出（預設）</option><option value="true" ${d.canExportExcel===true?'selected':''}>允許匯出個人出勤 Excel</option></select><span class="small muted">不授予管理員或其他人員資料權限；停用人員即撤銷。</span></label>`:''}</div>
   <div class="team-editor-actions"><span class="small muted">變更會寫入 Google Sheets 的稽核紀錄。${isProject?'舊工作項目的專案文字不會被改寫。':''}</span>
   <button class="soft-button primary" data-action="admin-save" ${adminState.saving?'disabled':''}>儲存${typeLabel}</button></div>
   </section>`):''}${renderAnnualUsage()}`;
}
export async function saveAdmin(){
 if(!adminState.draft||adminState.saving)throw Error('管理表單尚未就緒');
 const d=adminState.draft;
 if(!d.name?.trim())throw Error('請輸入名稱');
 const isProject=d.kind==='projects',isCatalog=['categories','categoryGroups'].includes(d.kind);
 if(!isProject&&d.kind!=='employees'&&!isCatalog)throw Error('管理類別錯誤');
 const employment=d.kind==='employees'&&d.employmentSupported&&!d.employmentProfileIssue?{hireDate:d.hireDate||'',continuousFullTimeConfirmed:d.continuousFullTimeConfirmed===true}:null;
 if(employment&&((employment.hireDate&&!validEmploymentDate(employment.hireDate))||(!employment.hireDate&&employment.continuousFullTimeConfirmed)))throw Error('請設定有效到職日或取消年資適用確認');
 adminState.requestId=adminState.requestId||uid();
 adminState.saving=true;
 try{
  const method=isCatalog?'wpOwnerSaveCategories':
   isProject?'wpOwnerSaveProject':'wpOwnerSaveEmployee';
  const catalog=isCatalog?editCategoryCatalog(categoryCatalog(adminState.data.categories,adminState.data.categoryCatalog),d):null;
  const payload=isCatalog?{
    categories:activeCatalogNames(catalog),catalog,
    expectedRevision:adminState.data.categoryRevision||0,requestId:adminState.requestId
   }:{id:d.id,name:d.name,active:d.active,...(d.kind==='employees'?{canExportExcel:d.canExportExcel===true,...(employment?{employmentProfile:employment}:{})}:{}),
   expectedRevision:d.revision||0,requestId:adminState.requestId};
  const result=await cloudCall(method,payload);
  if(!result?.ok)throw Error('雲端沒有確認更新');
  if(employment){const saved=result.employees?.find(p=>p.id===d.id||!d.id&&p.name===d.name.trim());
   if(!saved||saved.employmentProfileIssue||saved.hireDate!==employment.hireDate||saved.continuousFullTimeConfirmed!==employment.continuousFullTimeConfirmed)throw Error('雲端未確認到職資料，請重新同步核對版本');
  }
  adminState.data=await cloudCall('wpOwnerBootstrap');
  adminState.draft=null;adminState.dirty=false;adminState.requestId=null;adminState.phase='ready';
  return result;
 }finally{adminState.saving=false;}
}

export function renderMaintenance(){
 const a=maintenanceState,d=a.data;
 return '<section class="soft-card card-pad-lg section-space"><div class="card-head"><div><h2 class="card-title">營運維護與稽核</h2><p class="card-sub">私人管理員查閱操作紀錄及已刪除日誌。備份僅由資料持有者執行，不覆寫正式資料。</p></div></div>'+
 '<div class="form-fields"><label class="form-group"><span class="field-label">查詢月份</span><input class="input" type="month" data-maintenance-month value="'+esc(a.month)+'" '+(a.busy?'disabled':'')+'></label>'+
 '<div class="form-group"><span class="field-label">操作</span><button class="soft-button" data-action="maintenance-load" '+(a.busy?'disabled':'')+'>查詢操作紀錄</button></div></div>'+
 (a.error?'<p role="alert" class="small">'+esc(a.error)+'</p>':'')+
 (d?'<div class="notice"><div><strong>'+esc(d.pausedAt?'目前已暫停日常寫入':'日常寫入未暫停')+'</strong><p>存取模式：'+esc(d.accessMode||'legacy')+'。'+esc(d.pausedAt?'停寫開始 '+d.pausedAt:'正式刪除須由資料持有者先停寫並確認無進行中寫入。')+'</p></div></div><p class="small muted">每日備份：'+(d.schedule?.configured?'已登記排程（須核對實際執行）':'尚未啟用；可採手動備份')+'</p>'+(d.schedule?.lastRun?'<div class="maintenance-list"><div><strong>最近執行 '+esc(d.schedule.lastRun.day)+' · '+(d.schedule.lastRun.ok?'通過':'部分失敗')+'</strong><span>'+esc((d.schedule.lastRun.results||[]).map(x=>x.target+'：'+(x.ok?'完成':x.error||'失敗')).join('；'))+'</span></div></div>':'')+'<p class="small muted">'+esc(d.month)+' · 稽核 '+d.auditCount+' 筆 · 已刪除 '+d.deletedCount+' 筆（各顯示最近至多 100 筆）</p>'+
 '<div class="maintenance-list">'+d.audit.map(x=>'<div><strong>'+esc(x.action)+'</strong><span>'+esc(x.occurredAt)+' · '+esc(x.actor)+' · '+esc(x.recordId)+'</span></div>').join('')+'</div>'+
 '<h3 class="card-title section-space">已刪除日誌（唯讀）</h3><div class="maintenance-list">'+d.deleted.map(x=>'<div><strong>'+esc(x.date)+' · '+esc(x.employeeName)+'</strong><span>版本 '+x.revision+' · '+esc(x.id)+'</span><button type="button" class="soft-button sm" data-action="maintenance-recovery" data-id="'+esc(x.id)+'" '+(a.busy?'disabled':'')+'>核對復原資料</button></div>').join('')+'</div>':'')+
 (a.recovery?'<div class="notice" role="status"><div><strong>復原資料已讀取 · '+esc(a.recovery.journal.date)+'</strong><p>'+esc(a.recovery.activeCollision?'同人同日已有正式紀錄，禁止覆蓋，請人工合併。':'目前未發現同日正式紀錄，仍須重新核對後人工補登。')+'</p><p>'+a.recovery.journal.tasks.length+' 項工作 · 此資料僅供核對，不會寫回。</p><button type="button" class="soft-button sm" data-action="maintenance-recovery-download" '+(a.busy?'disabled':'')+'>下載復原 JSON</button></div></div>':'')+
 '<div class="divider"></div><h3 class="card-title">建立獨立備份</h3><p class="small muted">須預先配置持有者專用備份資料夾；建議於暫停填寫時執行。每次僅複製一份檔案，並非整庫原子快照。</p>'+
 '<div class="row" style="flex-wrap:wrap"><button class="soft-button" data-action="maintenance-backup" data-target="control" '+(a.busy?'disabled':'')+'>備份控制表</button><button class="soft-button" data-action="maintenance-backup" data-target="month" '+(a.busy?'disabled':'')+'>備份所選月份</button></div>'+
 (a.backup?'<p class="small muted" role="status">副本：'+esc(a.backup.name)+' · '+a.backup.sheets.length+' 個工作表。請在私人 Drive 確認。</p>':'')+'</section>';
}
export async function loadMaintenance(month){
 const a=maintenanceState;if(a.busy)return;
 a.month=month;a.busy=true;a.data=null;a.recovery=null;a.error='';
 try{const result=await cloudCall('wpOwnerMaintenance',{month});if(result?.month!==month||!Array.isArray(result.audit)||!Array.isArray(result.deleted))throw Error('稽核回應格式錯誤');a.data=result;}
 catch(e){a.error=e.message;}finally{a.busy=false;}
}
export async function backupMaintenance(target){
 const a=maintenanceState;if(a.busy)return;
 if(a.backupTarget!==target||!a.backupRequest){a.backupTarget=target;a.backupRequest=uid();}
 a.busy=true;a.error='';a.backup=null;
 try{const result=await cloudCall('wpOwnerBackupWorkbook',{target,requestId:a.backupRequest},{timeoutMs:180000});if(!result?.ok||!Array.isArray(result.sheets))throw Error('未確認備份結果');a.backup=result;a.backupRequest=null;a.backupTarget='';}
 catch(e){a.error=e.message+'；如結果未確認，請先檢查私人 Drive，再使用同一目標重試。';}finally{a.busy=false;}
}

export async function previewMaintenanceRecovery(id){
 const a=maintenanceState;if(a.busy)return;
 const row=a.data?.deleted.find(x=>x.id===id);if(!row)return;
 a.busy=true;a.recovery=null;a.error='';
 try{
  const result=await cloudCall('wpOwnerRecoveryPreview',{journalId:id,date:row.date,expectedRevision:row.revision});
  if(result?.readOnly!==true||result.journal?.id!==id||!Array.isArray(result.journal.tasks))throw Error('復原資料格式錯誤');
  a.recovery=result;
 }catch(e){a.error=e.message;}finally{a.busy=false;}
}
export function downloadMaintenanceRecovery(){
 const data=maintenanceState.recovery;if(!data||maintenanceState.busy)return;
 download('WorkPulse-Recovery-'+data.journal.date+'-'+data.journal.id+'.json',JSON.stringify(data,null,2),'application/json');
}

/** 正式身分控制台：只在 unified owner 路由顯示，配對碼僅保存在當前畫面記憶體。 */
export const accessAdminState={busy:false,data:null,personId:'',code:null,error:'',generation:0,timer:null};
const coreRoleLabels={staff:'一般員工','journal-editor':'日誌編輯','attendance-editor':'出勤編輯','core-viewer':'唯讀人員','design-viewer':'美工唯讀','design-editor':'美工編輯'};
const coreGrantLabels={'journal.read.self':'讀取本人日誌','journal.write.self':'編輯本人日誌','attendance.read.self':'讀取本人出勤','attendance.write.self':'編輯本人出勤','design.read':'查閱美工','design.write':'編輯美工'};
export function clearAccessAdminCode(){
 clearTimeout(accessAdminState.timer);accessAdminState.timer=null;accessAdminState.code=null;
 if(typeof document!=='undefined')document.querySelector('[data-wp-pairing-secret]')?.remove();
}
export function resetAccessAdmin(){
 clearAccessAdminCode();Object.assign(accessAdminState,{busy:false,data:null,personId:'',error:'',generation:accessAdminState.generation+1});
}
export function selectAccessAdminPerson(id){
 const a=accessAdminState;if(a.busy||!a.data?.people?.some(p=>p.id===id))return;
 clearAccessAdminCode();a.personId=id;a.error='';
}
// 角色先設定、再配對，避免發出登入後無可用功能的一次性配對碼。
export function accessPersonReady(data,person){
 return !!(data?.enabled&&data.rolesEnabled&&person?.role?.active&&(person.role.roles.length||person.role.grants.length));
}
const accessSetupMessages={
 'domain-only':'目前僅公司網域管理員可進入。需先由持有者核對員工免 Google 登入設定。',
 'shared-config-invalid':'員工登入設定尚未通過安全檢查。請持有者私下核對公司存取碼、簽章密鑰、配對模式與公司範圍；保留原值，不要重置。',
 'personal-required':'尚未啟用逐人裝置配對。請持有者先核對專屬登入模式。',
 'roles-required':'逐人配對已設定，但尚未啟用公司角色模式。請先完成角色設定再發出配對碼。'
};
function validateAccessAdmin(data){
 // GAS 物件傳輸可能遺失空值；新版使用顯式 JSON，仍逐項驗證。
 if(typeof data==='string'){try{data=JSON.parse(data);}catch{throw Error('身分管理清冊 JSON 格式異常');}}
 if(typeof data?.enabled!=='boolean'||typeof data.rolesEnabled!=='boolean'||data.rolesEnabled&&!data.enabled)throw Error('身分管理回應異常');
 if(data.setupState!==undefined&&(!['domain-only','shared-config-invalid','personal-required','roles-required','ready'].includes(data.setupState)||data.enabled!==['roles-required','ready'].includes(data.setupState)||data.rolesEnabled!==(data.setupState==='ready')))throw Error('身分啟用狀態回應異常');
 if(!data.enabled&&!data.people)return {...data,people:[],devices:[]}; // 相容舊版唯讀狀態
 if(!Array.isArray(data.people))throw Error('身分管理：員工清冊格式異常');
 if(!Array.isArray(data.devices))throw Error('身分管理：裝置清冊格式異常');
 if(data.people.some(p=>!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'))throw Error('身分管理：員工識別格式異常');
 if(data.people.some(p=>p.role!==null&&(!p.role||typeof p.role.active!=='boolean'||!Number.isSafeInteger(p.role.revision)||p.role.revision<1||!Array.isArray(p.role.roles)||!Array.isArray(p.role.grants)||[...p.role.roles,...p.role.grants].some(k=>typeof k!=='string'))))throw Error('身分管理：角色資料格式異常');
 if(new Set(data.people.map(p=>p.id)).size!==data.people.length)throw Error('身分管理：員工識別重複');
 if(data.devices.some(d=>!d||typeof d.deviceId!=='string'||typeof d.personId!=='string'||!Number.isSafeInteger(d.createdAt)||!Number.isSafeInteger(d.expiresAt)))throw Error('身分管理：裝置資料格式異常');
 return data;
}
export async function runAccessAdmin(input,onExpire){
 const a=accessAdminState;if(a.busy)return;
 clearAccessAdminCode();a.busy=true;a.error='';if(input.action==='status')a.data=null;const generation=a.generation;
 try{
  const result=await cloudCall('wpOwnerAccessAdmin',input.action==='status'?{action:'status',format:'json-v1'}:input);
  if(a.generation!==generation)return;
  if(input.action==='pair'){
   if(result?.prepared!==true||result.personId!==input.personId||!/^[-A-Za-z0-9_]{43}$/.test(result.code||'')||!Number.isSafeInteger(result.expiresAt)||result.expiresAt<=Date.now())throw Error('配對回應異常，請重新產生');
   if(typeof document!=='undefined'&&document.hidden)return;
   a.code={value:result.code,expiresAt:result.expiresAt};
   a.timer=setTimeout(()=>{if(a.generation===generation){clearAccessAdminCode();onExpire?.();}},Math.max(0,result.expiresAt-Date.now()));
   return;
  }
  if(input.action==='role'&&(result?.personId!==input.role.personId||result.revision!==input.role.expectedRevision+1))throw Error('角色儲存未確認，請重新讀取');
  if(input.action==='revoke'&&typeof result?.revoked!=='boolean')throw Error('撤權結果未確認，請重新讀取');
  const data=validateAccessAdmin(input.action==='status'?result:await cloudCall('wpOwnerAccessAdmin',{action:'status',format:'json-v1'}));
  if(a.generation!==generation)return;
  a.data=data;if(!data.people?.some(p=>p.id===a.personId))a.personId=data.people?.[0]?.id||'';
 }catch(e){if(a.generation===generation){a.error=e.message||'身分管理操作未確認，請重新讀取';a.data=null;clearAccessAdminCode();}}
 finally{if(a.generation===generation)a.busy=false;}
}
export function renderAccessAdmin(){
 const a=accessAdminState,d=a.data,p=d?.people?.find(x=>x.id===a.personId),role=p?.role,disabled=a.busy?' disabled':'',pairReady=accessPersonReady(d,p);
 const roleLabels=d?.company==='dian'?{'dispatch-viewer':'工作交代唯讀','dispatch-editor':'工作交代編輯'}:coreRoleLabels,grantLabels=d?.company==='dian'?{'dispatch.read':'讀取工作交代','dispatch.write':'編輯工作交代'}:coreGrantLabels;
 const checks=(items,selected,attr)=>Object.entries(items).map(([key,label])=>'<label class="row"><input type="checkbox" '+attr+'="'+esc(key)+'" '+(selected.includes(key)?'checked':'')+disabled+'> '+esc(label)+'</label>').join('');
 return '<section class="soft-card card-pad-lg section-space" data-wp-access-admin><div class="card-head"><div><h2 class="card-title">身分權限與裝置管理</h2><p class="card-sub">公司持有者專用，員工免 Google 登入。</p></div><button class="soft-button" data-action="access-admin-load"'+disabled+'>重新讀取</button></div>'+
 (a.error?'<p role="alert">'+esc(a.error)+'</p>':'')+
 (!d?(a.busy?mobileSkeleton('正在讀取人員與權限…'):'<p class="small muted">讀取人員與權限後即可管理。</p>'):!d.enabled?'<p class="notice">'+esc(accessSetupMessages[d.setupState]||'目前尚未啟用員工專屬登入。')+' 名冊已讀取；不需要等員工首次登入。</p><div class="maintenance-list">'+(d.people.length?d.people.map(x=>'<div><strong>'+esc(x.name)+'</strong><span class="small muted">待啟用身分權限</span></div>').join(''):'<p class="small muted">尚未新增有效人員。</p>')+'</div><p class="small muted">請持有者先完成員工登入模式設定；既有資料與登入方式不變。</p>':
 '<p role="status" class="small muted">有效名冊 '+d.people.length+' 人 · 已配置有效角色 '+d.people.filter(x=>accessPersonReady(d,x)).length+' 人 · 已配對 '+new Set(d.devices.filter(x=>d.people.some(p=>p.id===x.personId)).map(x=>x.personId)).size+' 人</p><div class="form-fields"><label class="form-group"><span class="field-label">員工</span><select class="input" data-access-admin-person'+disabled+'>'+d.people.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===a.personId?'selected':'')+'>'+esc(x.name)+(accessPersonReady(d,x)?' · 角色已設定':' · 待設定角色')+'</option>').join('')+'</select></label></div>'+
 (!d.people.length?'<p class="notice">請先至人員與基礎資料新增員工。</p>':'')+
 (a.code&&a.code.expiresAt>Date.now()?'<div class="notice" data-wp-pairing-secret><div><strong>僅管理員可見 · 10 分鐘內使用</strong><p style="overflow-wrap:anywhere"><code>'+esc(a.code.value)+'</code></p><button class="soft-button sm" data-action="access-admin-hide">隱藏配對碼</button></div></div>':'')+
 (p&&d.rolesEnabled?'<details open><summary>本人資料角色與個別能力 · 第 '+(role?.revision||0)+' 版</summary><div class="form-fields"><div class="form-group"><span class="field-label">複數角色</span>'+checks(roleLabels,role?.roles||[],'data-access-role')+'</div><div class="form-group"><span class="field-label">個別授權</span>'+checks(grantLabels,role?.grants||[],'data-access-grant')+'</div></div><label class="row"><input type="checkbox" data-access-role-active '+(role?.active?'checked':'')+disabled+'> 啟用角色資格</label><button class="soft-button primary" data-action="access-admin-save-role"'+disabled+'>儲存角色</button><p class="small muted">僅支援本公司已接線功能，寫入必須包含讀取權限。</p></details>':'')+
 (!d.rolesEnabled?'<p class="notice">'+esc(accessSetupMessages['roles-required'])+'</p>':'')+
 (p?'<div class="row section-space"><button class="soft-button primary" data-action="access-admin-pair"'+(a.busy||!pairReady?' disabled':'')+'>產生一次性配對碼</button></div><p class="small muted">'+(pairReady?'新碼會取代尚未使用的舊碼。請由你親自在指定裝置輸入。':'先儲存並啟用至少一項角色或個別能力，再進行裝置配對。')+'</p>':'')+'<h3 class="card-title section-space">已配對裝置</h3><div class="maintenance-list">'+(p?d.devices.filter(x=>x.personId===p.id).map(x=>'<div><strong>'+esc(x.deviceId.slice(0,8))+' · '+esc(new Date(x.createdAt).toLocaleString('zh-TW'))+'</strong><span>到期 '+esc(new Date(x.expiresAt).toLocaleString('zh-TW'))+'</span><button class="soft-button danger sm" data-action="access-admin-revoke" data-id="'+esc(x.deviceId)+'"'+disabled+'>撤權</button></div>').join('')||'<p class="small muted">目前沒有有效裝置。</p>':'')+'</div>')+'</section>';
}
