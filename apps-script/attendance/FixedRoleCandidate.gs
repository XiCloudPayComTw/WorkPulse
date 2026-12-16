/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private fixed-person attendance read gateway and locked write preparation.
 * No production import, public RPC, payroll persistence, or actual write.
 */
function wpFixedAttendanceContext_(companyId,token){
 var d=wpFixedDeviceContext_(),site=wpConfig_();
 if(companyId!=='jie'||d.cfg.props.getProperty('WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED')!=='true')throw Error('出勤尚未授權');
 var owner=token===null,employeeId=null,actor;
 if(owner){wpFixedDeviceOwner_(d);actor='owner:'+d.owner;}
 else{var i=wpFixedPersonPermissionIdentity_(token);employeeId=i.employeeId;actor='employee:'+employeeId;}
 var scope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(['workpulse:jie:attendance:fixed-role:v1',d.scope,site.sheetId,actor]),Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
 return {owner:owner,employeeId:employeeId,actor:actor,scope:scope};
}
function wpFixedAttendanceCan_(c,token,cap,target){
 return c.owner||wpFixedRoleAuthorize_(token,{companyId:'jie',capability:cap,targetEmployeeId:target}).allowed===true;
}
function wpFixedAttendanceTargets_(c,token,control){
 var ids=wsPeople_(control,false).map(function(p){return p.id;});
 if(ids.length>500||new Set(ids).size!==ids.length||!ids.every(wpFixedDevicePerson_))throw Error('出勤名冊異常');
 if(wpFixedAttendanceCan_(c,token,'attendance.read.all',null))return ids;
 if(c.employeeId&&ids.indexOf(c.employeeId)>=0&&wpFixedAttendanceCan_(c,token,'attendance.read.self',c.employeeId))return [c.employeeId];
 throw Error('出勤未授權');
}
function wpFixedAttendanceStatus_(companyId,token){
 try{
  var c=wpFixedAttendanceContext_(companyId,token),control=wsBook_(),ids=wpFixedAttendanceTargets_(c,token,control);
  var paused=!!wpFieldPause_(control);
  return {companyId:'jie',allowed:true,scope:c.scope,employeeId:c.employeeId,canReadIds:ids,
   canWriteIds:paused?[]:ids.filter(function(id){return wpFixedAttendanceCan_(c,token,'attendance.write.all',id)||wpFixedAttendanceCan_(c,token,'attendance.write.self',id);}),
   canExportIds:ids.filter(function(id){return wpFixedAttendanceCan_(c,token,'attendance.export.all',id)||wpFixedAttendanceCan_(c,token,'attendance.export.self',id);}),
   canCalculate:wpFixedAttendanceCan_(c,token,'accounting.calculate',null),canManageSettings:c.owner};
 }catch(e){return {companyId:'jie',allowed:false};}
}
function wpFixedAttendanceRead_(companyId,token,scope,month,target){
 var initial=wpFixedAttendanceContext_(companyId,token);
 if(scope!==initial.scope||!wpFixedDevicePerson_(target))throw Error('出勤範圍不符');
 var m=wpMonth_(month);
 function check(){
  var c=wpFixedAttendanceContext_(companyId,token),control=wsBook_();
  if(c.scope!==scope||wpFixedAttendanceTargets_(c,token,control).indexOf(target)<0)throw Error('出勤未授權');
  return control;
 }
 check();var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var control=check(),file=wpMonthFile_(control,m,false),rows=wpAttRows_(file,target);
  var dates=new Set();
  if(rows.length>31||rows.some(function(r){if(r.employeeId!==target||r.date.slice(0,7)!==m||wpDate_(r.date)!==r.date||dates.has(r.date))return true;dates.add(r.date);return false;}))throw Error('出勤月份資料異常');
  var settings=wpAttConfig_(control,target,m),schedule=wpAttSchedule_(control,target,m);
  check();
  // Existing record/config decoders intentionally omit monthlyWage and overtimePay.
  return {companyId:'jie',scope:scope,month:m,employeeId:target,rows:rows,expectedDays:settings.expectedDays,schedule:{days:schedule.days,revision:schedule.revision}};
 }finally{lock.releaseLock();}
}
function wpFixedAttendanceValidated_(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('出勤資料錯誤');
 var allowed=['employeeId','date','dayType','startTime','endTime','breakMinutes','leaveType','leaveMinutes','notes','expectedRevision','requestId','workedMinutes','overtimeMinutes'];
 if(Object.keys(input).some(function(k){return allowed.indexOf(k)<0;}))throw Error('出勤欄位不符；禁止上傳薪資及試算金額');
 if(!wpFixedDevicePerson_(input.employeeId))throw Error('出勤人員無效');
 var id=String(input.employeeId||''),date=wpDate_(input.date),month=date.slice(0,7);
 var day=String(input.dayType||'workday'),leave=String(input.leaveType||'none');
 var request=String(input.requestId||''),revision=Number(input.expectedRevision);
 if(WP_ATTENDANCE_DAYS.indexOf(day)<0||WP_ATTENDANCE_LEAVES.indexOf(leave)<0)throw Error('日別或假別錯誤');
 if(!/^[a-zA-Z0-9_-]{12,120}$/.test(request)||!Number.isSafeInteger(revision)||revision<0)throw Error('版本或識別碼無效');
 var leaveMinutes=Number(input.leaveMinutes||0),pause=Number(input.breakMinutes||0);
 if(!Number.isInteger(leaveMinutes)||leaveMinutes<0||leaveMinutes>480||(leave==='none'&&leaveMinutes))throw Error('請假分鐘數無效');
 var worked=wpAttMinutes_(input),notes=wpText_(input.notes,1000);
 if(!worked&&!leaveMinutes)throw Error('請填寫出勤時間或請假');
 return {employeeId:id,date:date,month:month,dayType:day,startTime:String(input.startTime||''),endTime:String(input.endTime||''),breakMinutes:pause,workedMinutes:worked,overtimeMinutes:wpAttExtra_(day,worked),leaveType:leave,leaveMinutes:leaveMinutes,notes:notes,requestId:request,expectedRevision:revision};
}
// The future writer must remain inside this ScriptLock; no callback is exposed to a browser.
function wpFixedAttendanceWithWrite_(companyId,token,scope,input,commit){
 if(typeof commit!=='function'||!input||!wpFixedDevicePerson_(input.employeeId))throw Error('出勤寫入格式無效');
 var target=input.employeeId,initial=wpFixedAttendanceContext_(companyId,token);
 if(initial.scope!==scope)throw Error('出勤範圍不符');
 function check(){
  var c=wpFixedAttendanceContext_(companyId,token),control=wsBook_();
  if(c.scope!==scope||c.actor!==initial.actor||wpFixedAttendanceTargets_(c,token,control).indexOf(target)<0||
   (!wpFixedAttendanceCan_(c,token,'attendance.write.all',target)&&!wpFixedAttendanceCan_(c,token,'attendance.write.self',target)))throw Error('出勤寫入未授權');
  wpAttEmployee_(control,target);
  if(wpFieldPause_(control))throw Error('維護中，暫停出勤儲存');
  return control;
 }
 check();var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var control=check(),p=wpFixedAttendanceValidated_(input);
  if(p.employeeId!==target)throw Error('出勤目標已變更');
  check();return commit({actor:initial.actor,employeeId:target,scope:scope,control:control,validated:p},check);
 }finally{lock.releaseLock();}
}
