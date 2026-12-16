/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private atomic attendance writer, isolated month workbook ONLY.
 * Requires Advanced Sheets service, deliberately not built/deployed in this batch.
 * Preserve historical Requests.actorEmail attendance:target;
 * record the verified actor in Audit and the dedicated exact-request index.
 */
var WP_FIXED_ATTENDANCE_INDEX_HEADERS_=['requestId','actor','employeeId','date','attendanceId','revision','digest'];
function wpFixedAttendanceDigest_(value){
 return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value),Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
}
function wpFixedAttendanceFingerprint_(p){
 return wpFixedAttendanceDigest_([p.employeeId,p.date,p.requestId,p.expectedRevision,p.dayType,p.startTime,p.endTime,p.breakMinutes,p.workedMinutes,p.overtimeMinutes,p.leaveType,p.leaveMinutes,p.notes]);
}
function wpFixedAttendanceWriteBook_(control,month){
 var props=PropertiesService.getScriptProperties(),ns=String(props.getProperty('WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE')||'');
 if(props.getProperty('WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES')!=='true'||!/^[a-f0-9]{32}$/.test(ns))throw Error('僅允許隔離出勤寫入驗收');
 var book=wpMonthFile_(control,month,false);
 if(!book||book.getId()===wpConfig_().sheetId)throw Error('須先準備專用測試月份工作簿');
 var names=book.getSheets().map(function(s){return s.getName();}).sort();
 if(JSON.stringify(names)!==JSON.stringify(['Attendance','Audit','FixedAttendanceRequests','LabGuard','Requests']))throw Error('非專用出勤測試工作簿');
 var guard=book.getSheetByName('LabGuard'),g=guard.getRange(1,1,1,1);
 if(guard.getLastRow()!==1||guard.getLastColumn()!==1||g.getValues()[0][0]!=='workpulse:jie:attendance:fixed-role:v1:'+ns+':'+month||g.getFormulas()[0][0])throw Error('出勤隔離標記不符');
 ['Attendance','Requests','Audit','FixedAttendanceRequests'].forEach(function(name){
  var sheet=book.getSheetByName(name),headers=name==='FixedAttendanceRequests'?WP_FIXED_ATTENDANCE_INDEX_HEADERS_:WP_HEADERS[name],n=sheet.getLastRow();
  if(n<1||n>10001||sheet.getLastColumn()!==headers.length||JSON.stringify(sheet.getRange(1,1,1,headers.length).getValues()[0])!==JSON.stringify(headers))throw Error('出勤測試工作表格式不符');
  for(var offset=0;offset<n;offset+=200)if(sheet.getRange(offset+1,1,Math.min(200,n-offset),headers.length).getFormulas().some(function(row){return row.some(Boolean);}))throw Error('測試工作表不得含公式');
 });
 return book;
}
function wpFixedAttendanceIndexRows_(book){
 var s=book.getSheetByName('FixedAttendanceRequests'),n=s.getLastRow()-1;
 if(!n)return [];
 var seen=new Set();
 return s.getRange(2,1,n,WP_FIXED_ATTENDANCE_INDEX_HEADERS_.length).getValues().map(function(row){
  var item={};WP_FIXED_ATTENDANCE_INDEX_HEADERS_.forEach(function(k,i){item[k]=row[i];});
  if(typeof item.requestId!=='string'||! /^[A-Za-z0-9_-]{12,120}$/.test(item.requestId)||seen.has(item.requestId)||typeof item.actor!=='string'||! /^(employee:|owner:).+/.test(item.actor)||!wpFixedDevicePerson_(item.employeeId)||wpDate_(item.date)!==item.date||typeof item.attendanceId!=='string'||!item.attendanceId||!Number.isSafeInteger(item.revision)||item.revision<1||typeof item.digest!=='string'||!/^[a-f0-9]{64}$/.test(item.digest))throw Error('出勤請求索引損毀');
  seen.add(item.requestId);return item;
 });
}
function wpFixedAttendanceRowData_(row){
 return {values:row.map(function(v){
  if(typeof v==='number'&&Number.isFinite(v))return {userEnteredValue:{numberValue:v}};
  if(typeof v==='string')return {userEnteredValue:{stringValue:v}};
  throw Error('出勤欄位格式無效');
 })};
}
function wpFixedAttendanceAppend_(sheet,rows){
 return {appendCells:{sheetId:sheet.getSheetId(),rows:rows.map(wpFixedAttendanceRowData_),fields:'userEnteredValue'}};
}
function wpFixedAttendanceSave_(companyId,token,scope,payload){
 return wpFixedAttendanceWithWrite_(companyId,token,scope,payload,function(prepared,assertCurrent){
  var p=prepared.validated,month=p.date.slice(0,7),book=wpFixedAttendanceWriteBook_(prepared.control,month);
  var sheet=wpSheet_(book,'Attendance'),rows=wpRows_(sheet),requests=wpRows_(wpSheet_(book,'Requests')),audit=wpRows_(wpSheet_(book,'Audit')),index=wpFixedAttendanceIndexRows_(book),digest=wpFixedAttendanceFingerprint_(p);
  var prior=index.find(function(r){return r.requestId===p.requestId;}),legacy=requests.filter(function(r){return String(r.requestId)===p.requestId;}),matching=rows.filter(function(r){return String(r.date)===p.date&&String(r.employeeId)===p.employeeId;});
  if(matching.length>1)throw Error('出勤重複，須人工核對');
  if(prior){
   if(prior.actor!==prepared.actor||prior.employeeId!==p.employeeId||prior.date!==p.date||prior.revision!==p.expectedRevision+1||prior.digest!==digest)throw Error('原請求人員、版本或內容不符');
   if(legacy.length!==1||String(legacy[0].actorEmail)!=='attendance:'+p.employeeId||String(legacy[0].journalId)!==prior.attendanceId||Number(legacy[0].revision)!==prior.revision)throw Error('原請求索引不一致');
   var matches=audit.filter(function(r){return String(r.requestId)===p.requestId;});
   if(matches.length!==1||String(matches[0].actorEmail)!==prepared.actor||String(matches[0].journalId)!==prior.attendanceId||Number(matches[0].revision)!==prior.revision||['attendance.created','attendance.updated'].indexOf(String(matches[0].action))<0)throw Error('原請求稽核不一致');
   var r=matching[0];
   if(!r||String(r.attendanceId)!==prior.attendanceId||Number(r.revision)!==prior.revision||String(r.requestId)!==p.requestId)throw Error('CONFLICT:原請求已儲存但後續有異動');
   var result=wpAttRecord_(r);
   // Verify stored normalized content as well as the request index. Never return pay.
   var persisted={employeeId:result.employeeId,date:result.date,requestId:p.requestId,expectedRevision:p.expectedRevision,dayType:result.dayType,startTime:result.startTime,endTime:result.endTime,breakMinutes:result.breakMinutes,workedMinutes:result.workedMinutes,overtimeMinutes:result.overtimeMinutes,leaveType:result.leaveType,leaveMinutes:result.leaveMinutes,notes:wpText_(result.notes,1000)};
   if(wpFixedAttendanceFingerprint_(persisted)!==digest||String(r.overtimePay||'')!=='')throw Error('原請求資料不一致');
   assertCurrent();return {ok:true,deduplicated:true,row:result};
  }
  if(legacy.length||rows.some(function(r){return String(r.requestId)===p.requestId;})||audit.some(function(r){return String(r.requestId)===p.requestId;}))throw Error('原請求未能確認，須人工核對');
  var existing=matching[0],revision=existing?Number(existing.revision):0;
  if(!Number.isSafeInteger(revision)||revision<0||revision!==p.expectedRevision||revision>=Number.MAX_SAFE_INTEGER)throw Error('CONFLICT:出勤紀錄已被更新');
  var id=existing?String(existing.attendanceId):Utilities.getUuid(),next=revision+1,now=new Date().toISOString();
  if(!wpFixedDevicePerson_(id)||rows.some(function(r){return r!==existing&&String(r.attendanceId)===id;}))throw Error('出勤識別碼異常');
  var requestSheet=wpSheet_(book,'Requests'),auditSheet=wpSheet_(book,'Audit'),indexSheet=book.getSheetByName('FixedAttendanceRequests');
  if([requestSheet,auditSheet,indexSheet].some(function(s){return s.getLastRow()>=10001;})||(!existing&&sheet.getLastRow()>=10001))throw Error('隔離工作簿容量達上限');
  var values=[id,p.date,p.employeeId,p.dayType,p.startTime,p.endTime,p.breakMinutes,p.workedMinutes,p.overtimeMinutes,p.leaveType,p.leaveMinutes,'',p.notes,next,now,p.requestId];
  var updates=[];
  if(existing)updates.push({updateCells:{start:{sheetId:sheet.getSheetId(),rowIndex:existing.__row-1,columnIndex:0},rows:[wpFixedAttendanceRowData_(values)],fields:'userEnteredValue'}});
  else updates.push(wpFixedAttendanceAppend_(sheet,[values]));
  updates.push(wpFixedAttendanceAppend_(requestSheet,[[p.requestId,'attendance:'+p.employeeId,id,next,now]]));
  updates.push(wpFixedAttendanceAppend_(auditSheet,[[Utilities.getUuid(),now,prepared.actor,existing?'attendance.updated':'attendance.created',id,next,p.requestId]]));
  updates.push(wpFixedAttendanceAppend_(indexSheet,[[p.requestId,prepared.actor,p.employeeId,p.date,id,next,digest]]));
  var current=assertCurrent(),checked=wpFixedAttendanceWriteBook_(current,month);
  if(checked.getId()!==book.getId())throw Error('出勤工作簿已變更');
  assertCurrent();
  Sheets.Spreadsheets.batchUpdate({requests:updates},book.getId());
  var obj={};WP_HEADERS.Attendance.forEach(function(key,i){obj[key]=values[i];});
  return {ok:true,deduplicated:false,row:wpAttRecord_(obj)};
 });
}
