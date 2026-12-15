/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Independent attendance lab, one synthetic month. No production controller or range/export RPC.
 */
function wpFixedAttendanceLabResource_(){
 wpConfig_();
 var p=PropertiesService.getScriptProperties(),id=String(p.getProperty('WP_FIXED_LAB_ATTENDANCE_BOOK')||''),month=wpMonth_(p.getProperty('WP_FIXED_LAB_ATTENDANCE_MONTH')),ns=String(p.getProperty('WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE')||'');
 if(p.getProperty('WP_FIXED_LAB_ATTENDANCE_ENABLED')!=='true'||p.getProperty('WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED')!=='true'||!/^[A-Za-z0-9_-]{8,200}$/.test(id)||!/^[a-f0-9]{32}$/.test(ns))throw Error('出勤隔離設定不完整');
 return {id:id,month:month,namespace:ns,books:wpFixedRangeResource_(month,id,p.getProperty('WP_FIXED_LAB_ATTENDANCE_EXTRA_BOOKS'))};
}
// Virtual read-only control data: no live configuration, no persisted salary.
var WP_FIXED_ATTENDANCE_LAB_CONTROL_={getSheetByName:function(name){if(name==='AttendanceSettings')return 'fixed-lab-attendance-settings';if(name==='Meta')return 'fixed-lab-attendance-meta';throw Error('禁止存取控制表');}};
function wsBook_(){wpConfig_();return WP_FIXED_ATTENDANCE_LAB_CONTROL_;}
function wpMonthFile_(control,month,create){
 if(control!==WP_FIXED_ATTENDANCE_LAB_CONTROL_||create!==false)throw Error('禁止建立或存取正式月份');
 var c=wpFixedAttendanceLabResource_();
 var selected=c.books.find(function(x){return x.month===wpMonth_(month);});if(!selected)throw Error('僅允許指定測試月份');
 var book=SpreadsheetApp.openById(selected.id);
 if(book.getId()!==selected.id)throw Error('工作簿不符');
 wpFixedAttendanceValidateBook_(book,month,c.namespace);
 // All test rows must have empty pay. Never adopt a real payroll workbook.
 var attendance=wpFixedAttendanceLabSheet_(book,'Attendance'),count=attendance.getLastRow()-1,payColumn=WP_HEADERS.Attendance.indexOf('overtimePay')+1;
 if(payColumn<1||count<0||count>10000)throw Error('測試出勤簿格式不符');
 if(count&&attendance.getRange(2,payColumn,count,1).getValues().some(function(row){return row[0]!=='';}))throw Error('測試出勤簿不得含薪資');
 return book;
}
function wpSheet_(book,name){
 if(book===WP_FIXED_ATTENDANCE_LAB_CONTROL_){if(name!=='Meta')throw Error('禁止存取控制表');return 'fixed-lab-attendance-meta';}
 if(['Attendance','Requests','Audit'].indexOf(name)<0)throw Error('非出勤隔離資料表');
 return wpFixedAttendanceLabSheet_(book,name);
}
function wpRows_(sheet){
 if(sheet==='fixed-lab-attendance-settings')return wsPeople_(wsBook_(),false).map(function(p){return {employeeId:p.id,month:wpFixedAttendanceLabResource_().month,expectedDays:22,revision:1};});
 if(sheet==='fixed-lab-attendance-meta')return wpFixedScheduleMetaRows_();
 return wpFixedAttendanceLabRows_(sheet);
}
function wpFieldPause_(book){
 if(book!==WP_FIXED_ATTENDANCE_LAB_CONTROL_)throw Error('禁止存取控制表');
 return PropertiesService.getScriptProperties().getProperty('WP_FIXED_LAB_ATTENDANCE_PAUSED')==='true';
}
function wpFixedLabAttendanceStatus(token){
 try{
  var c=wpFixedAttendanceLabResource_(),lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   var s=wpFixedAttendanceStatus_('jie',token);if(!s.allowed)return {companyId:'jie',allowed:false};
   var p=PropertiesService.getScriptProperties(),book=wsBook_(),writes=p.getProperty('WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES')==='true'&&!wpFieldPause_(book);
   return {companyId:'jie',mode:'isolated-attendance-lab',allowed:true,scope:s.scope,month:c.month,employeeId:s.employeeId,
    people:wsPeople_(book,false).filter(function(r){return s.canReadIds.indexOf(r.id)>=0;}).map(function(r){return {id:r.id,name:r.name};}),
    canReadIds:s.canReadIds,canWriteIds:writes?s.canWriteIds:[],canCalculate:s.canCalculate,canExportIds:s.canExportIds,canManageSettings:s.canManageSettings,exportEnabled:true,settingsEnabled:false,scheduleEnabled:s.canManageSettings&&p.getProperty('WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES')==='true'&&!wpFieldPause_(book),rangeMonths:c.books.map(function(x){return x.month;})};
  }finally{lock.releaseLock();}
 }catch(e){return {companyId:'jie',allowed:false};}
}
function wpFixedLabAttendanceRead(token,scope,month,target){
 try{var c=wpFixedAttendanceLabResource_();if(!c.books.some(function(x){return x.month===month;}))throw Error('month');wpFixedAuditDecision_('attendance',token,scope,target,'read');return wpFixedAttendanceRead_('jie',token,scope,month,target);}
 catch(e){throw Error('出勤讀取未確認，請核對權限與隔離設定');}
}
function wpFixedLabAttendanceSave(token,scope,payload){
 try{
  var c=wpFixedAttendanceLabResource_();
  if(!payload||typeof payload.date!=='string'||wpDate_(payload.date).slice(0,7)!==c.month)throw Error('month');
  wpFixedAuditDecision_('attendance',token,scope,payload.employeeId,'write');return Object.assign({scope:scope},wpFixedAttendanceSave_('jie',token,scope,payload));
 }catch(e){throw Error('出勤儲存未確認，請保留原請求並聯絡管理員核對');}
}

function doGet(e){
 var view=e&&e.parameter&&e.parameter.view;
 if(view==='owner-audit'){var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);return HtmlService.createHtmlOutput(WP_FIXED_AUDIT_HTML).setTitle('WorkPulse 出勤操作稽核');}
 if(view!=='attendance'&&view!=='owner-attendance')return wpFixedAttendanceBasePage_(e);
 wpFixedAttendanceLabResource_();var d=wpFixedDeviceContext_(),owner=view==='owner-attendance';
 if(owner)wpFixedDeviceOwner_(d);
 return HtmlService.createHtmlOutput(WP_FIXED_ATTENDANCE_HTML.replace('WP_FIXED_ATTENDANCE_SCOPE_PLACEHOLDER',d.scope).replace('WP_FIXED_ATTENDANCE_OWNER_PLACEHOLDER',owner?'true':'false')).setTitle('WorkPulse 固定員工出勤隔離驗收');
}

/** Explicit export permission, not implied by accounting.calculate. One test month only. */
function wpFixedLabAttendanceExport(token,scope,criteria){
 try{
  if(!criteria||Object.keys(criteria).sort().join(',')!=='employeeId,endDate,startDate'||!wpFixedDevicePerson_(criteria.employeeId))throw Error('format');
  var c=wpFixedAttendanceLabResource_(),a=wpDate_(criteria.startDate),b=wpDate_(criteria.endDate),id=criteria.employeeId;
  if(a!==criteria.startDate||b!==criteria.endDate||a>b)throw Error('range');
  function check(){var s=wpFixedLabAttendanceStatus(token);if(!s.allowed||s.scope!==scope||s.month!==c.month||s.canReadIds.indexOf(id)<0||s.canExportIds.indexOf(id)<0)throw Error('permission');}
  var selected=wpFixedRangeMonths_(c.books,a,b),rows=[];wpFixedAuditDecision_('attendance',token,scope,id,'export');
  check();selected.forEach(function(x){check();var result=wpFixedAttendanceRead_('jie',token,scope,x.month,id);rows=rows.concat(result.rows.filter(function(r){return r.date>=a&&r.date<=b;}));});check();
  if(rows.length>366||new Set(rows.map(function(r){return r.date;})).size!==rows.length)throw Error('duplicate');
  return {companyId:'jie',scope:scope,month:c.month,employeeId:id,startDate:a,endDate:b,rows:rows};
 }catch(e){throw Error('出勤匯出未授權或範圍未確認');}
}

function wpFixedLabAttendanceAudit(token,scope,month){
 try{
  if(token!==null)throw Error('owner only');
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);
   var c=wpFixedAttendanceContext_('jie',null);if(c.scope!==scope)throw Error('scope');
   var control=wsBook_(),book=wpMonthFile_(control,month,false);
   var rows=wpFixedAuditRows_(wpRows_(wpSheet_(book,'Audit')),wpFixedAttendanceIndexRows_(book),'attendance');
   wpFixedDeviceOwner_(wpFixedDeviceContext_());if(wpFixedAttendanceContext_('jie',null).scope!==scope)throw Error('scope');
   return {companyId:'jie',module:'attendance',scope:scope,month:month,records:rows,denials:wpFixedAuditDenials_('attendance')};
  }finally{lock.releaseLock();}
 }catch(e){throw Error('稽核讀取未確認');}
}
