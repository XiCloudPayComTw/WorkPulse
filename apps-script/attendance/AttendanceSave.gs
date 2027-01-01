/** Attendance write endpoint. Separate file to keep public APIs auditable. */
function wpAttendanceSave(input,token){
 wpFieldAccess_(token);
 if(!input||typeof input!=='object')throw Error('出勤資料錯誤');
 if(Object.prototype.hasOwnProperty.call(input,'monthlyWage')||Object.prototype.hasOwnProperty.call(input,'overtimePay'))
  throw Error('薪資及試算金額只在本機 Excel 處理，禁止上傳');
 var id=String(input.employeeId||''),date=wpDate_(input.date),month=date.slice(0,7);
 var revoke=input.action==='revoke';
 if(input.action!==undefined&&!revoke)throw Error('出勤操作無效');
 if(revoke&&Object.keys(input).some(function(k){return ['action','employeeId','date','requestId','expectedRevision'].indexOf(k)<0;}))throw Error('撤銷請求格式無效');
 var day=String(input.dayType||'workday'),leave=String(input.leaveType||'none');
 var request=String(input.requestId||''),revision=Number(input.expectedRevision);
 if(WP_ATTENDANCE_DAYS.indexOf(day)<0||WP_ATTENDANCE_LEAVES.indexOf(leave)<0)throw Error('日別或假別錯誤');
 if(!/^[a-zA-Z0-9_-]{12,120}$/.test(request)||!Number.isSafeInteger(revision)||revision<0)throw Error('版本或識別碼無效');
 var leaveMinutes=Number(input.leaveMinutes||0),pause=Number(input.breakMinutes||0);
 if(!Number.isInteger(leaveMinutes)||leaveMinutes<0||leaveMinutes>480||(leave==='none'&&leaveMinutes))throw Error('請假分鐘數無效');
 var worked=wpAttMinutes_(input),notes=wpText_(input.notes,1000);
 if(!revoke&&!worked&&!leaveMinutes)throw Error('請填寫出勤時間或請假');
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var verified=wpFieldAccess_(token),control=wsBook_();wpFieldWriteGuard_(control,token);wpFixedTarget_(token,control,id);wpCoreRoleGuard_(token,control,'attendance.write.self',id);wpAttEmployee_(control,id);
  var file=wpMonthFile_(control,month,!revoke);if(!file)throw Error('CONFLICT:沒有可撤銷的出勤紀錄');wpInitializeSheet_(file,'Attendance');
  var sheet=wpSheet_(file,'Attendance'),rows=wpRows_(sheet);
  var oldRequest=wpRows_(wpSheet_(file,'Requests')).find(function(x){return x.requestId===request;});
  if(oldRequest){
   if(oldRequest.actorEmail!=='attendance:'+id)throw Error('請求識別碼已被使用');
   var duplicate=rows.find(function(x){return x.attendanceId===oldRequest.journalId;});
   if(!duplicate)throw Error('先前儲存紀錄不完整');
   if(String(duplicate.employeeId)!==id||String(duplicate.date)!==date||Number(oldRequest.revision)!==revision+1)throw Error('CONFLICT:原請求日期、人員或版本不符，請先核對雲端');
   if(Number(duplicate.revision)!==Number(oldRequest.revision)||String(duplicate.requestId)!==request)throw Error('CONFLICT:原請求已儲存，但出勤後續已更新，請重新讀取');
   if((duplicate.dayType==='revoked')!==revoke)throw Error('CONFLICT:原請求操作不符');
   if(revoke){
    var events=wpRows_(wpSheet_(file,'Audit')).filter(function(x){return x.requestId===request&&x.journalId===duplicate.attendanceId&&Number(x.revision)===revision+1;});
    if(!events.some(function(x){return String(x.action).indexOf('attendance.revoke.prepared ')===0;}))throw Error('CONFLICT:缺少撤銷稽核，請管理員核對');
    if(!events.some(function(x){return x.action==='attendance.revoked';})){
     wpSheet_(file,'Audit').appendRow([Utilities.getUuid(),new Date().toISOString(),verified||'attendance:'+id,'attendance.revoked',duplicate.attendanceId,revision+1,request]);SpreadsheetApp.flush();
    }
   }
   return {ok:true,deduplicated:true,row:wpAttRecord_(duplicate)};
  }
  var existing=rows.find(function(x){return x.date===date&&x.employeeId===id;});
  var oldVersion=existing?Number(existing.revision)||0:0;
  // 若撤銷已寫入但請求收據中斷，原請求可完成收據；其他版本一律衝突。
  if(revoke&&existing&&existing.dayType==='revoked'&&existing.requestId===request&&oldVersion===revision+1){
   var audit=wpRows_(wpSheet_(file,'Audit')).find(function(x){return x.requestId===request&&String(x.action).indexOf('attendance.revoke.prepared ' )===0&&x.journalId===existing.attendanceId&&Number(x.revision)===oldVersion;});
   if(!audit)throw Error('CONFLICT:缺少撤銷稽核，請管理員核對');
   wpSheet_(file,'Requests').appendRow([request,'attendance:'+id,existing.attendanceId,oldVersion,existing.updatedAt]);
   wpSheet_(file,'Audit').appendRow([Utilities.getUuid(),new Date().toISOString(),(verified||'attendance:'+id),'attendance.revoked',existing.attendanceId,oldVersion,request]);
   SpreadsheetApp.flush();return {ok:true,deduplicated:true,row:wpAttRecord_(existing)};
  }
  if(revoke&&(!existing||existing.dayType==='revoked'))throw Error('CONFLICT:此日沒有可撤銷的出勤紀錄');
  if(oldVersion!==revision)throw Error('CONFLICT:出勤紀錄已被更新');
  var now=new Date().toISOString(),newId=existing?existing.attendanceId:Utilities.getUuid();
  if(revoke)day='revoked';
  var values=[newId,date,id,day,wpAttTime_(input.startTime),wpAttTime_(input.endTime),pause,worked,
   wpAttExtra_(day,worked),leave,leaveMinutes,'',notes,oldVersion+1,now,request];
  var obj={};WP_HEADERS.Attendance.forEach(function(key,i){obj[key]=values[i];});
  // 撤銷及清除已登記工時保留原始資料與新值；先留存變更意圖再寫入，不更改既有表頭。
  if(existing&&(revoke||(!worked&&Number(existing.workedMinutes)>0))){
   var auditSheet=wpSheet_(file,'Audit'),detail=(revoke?'attendance.revoke.prepared ':'attendance.clear.prepared ')+JSON.stringify({before:wpAttRecord_(existing),after:Object.assign(wpAttRecord_(obj),{updatedAt:''})});
   var prior=wpRows_(auditSheet).find(function(x){return x.requestId===request&&String(x.action).indexOf('attendance.')===0;});
   if(prior&&(prior.action!==detail||prior.journalId!==newId||Number(prior.revision)!==oldVersion+1))throw Error('CONFLICT:原出勤異動意圖不符');
   if(!prior){auditSheet.appendRow([Utilities.getUuid(),now,(verified||'attendance:'+id),detail,newId,oldVersion+1,request]);SpreadsheetApp.flush();}
  }
  if(existing)sheet.getRange(existing.__row,1,1,values.length).setValues([values]);else sheet.appendRow(values);
  wpSheet_(file,'Requests').appendRow([request,'attendance:'+id,newId,oldVersion+1,now]);
  wpSheet_(file,'Audit').appendRow([Utilities.getUuid(),now,(revoke?verified||'attendance:'+id:wpFieldAuditActor_(verified,'attendance:'+id)),
   revoke?'attendance.revoked':existing?'attendance.updated':'attendance.created',newId,oldVersion+1,request]);
  if(!revoke&&worked>720)wpSheet_(file,'Audit').appendRow([Utilities.getUuid(),now,wpFieldAuditActor_(verified,'attendance:'+id),'attendance.long-work-confirmed',newId,oldVersion+1,request]);
  SpreadsheetApp.flush();
  return {ok:true,deduplicated:false,row:wpAttRecord_(obj)};
 }finally{lock.releaseLock();}
}
