/** v0.9 attendance API. Public methods: wpAttendanceLoad and wpAttendanceSave.
 * Rates and expected workdays are configured only by the private administrator app.
 */
var WP_ATTENDANCE_DAYS=['workday','rest','holiday','weekly'];
var WP_ATTENDANCE_LEAVES=['none','annual','personal','sick','official','menstrual','compensatory','marriage','bereavement','maternity','prenatal','paternity','familyCare','occupational','pregnancyRest','parental','other'];
function wpAttTime_(v){
  var s=String(v==null?'':v).trim(),m=/^(\d{1,2}):([0-5]\d)$/.exec(s);
  return m&&Number(m[1])<24?('0'+m[1]).slice(-2)+':'+m[2]:s;
}
function wpAttClock_(v){
  var s=wpAttTime_(v);
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('時間必須使用 HH:mm');
  return Number(s.slice(0,2))*60+Number(s.slice(3));
}
function wpAttMinutes_(data){
  var a=String(data.startTime||''),b=String(data.endTime||''),pause=Number(data.breakMinutes||0);
  if(!Number.isInteger(pause)||pause<0||pause>1440)throw Error('休息分鐘數無效');
  if(!a&&!b)return 0;
  if(!a||!b)throw Error('請完整填寫上班與下班時間');
  var start=wpAttClock_(a),end=wpAttClock_(b);
  var span=end<=start?end+1440-start:end-start;
  if(pause>span)throw Error('休息時間超過出勤時段');
  if(span-pause>720&&data.longWorkConfirmed!==true)throw Error('單日實際工時超過 12 小時，請先確認實際工時');
  return span-pause;
}
function wpAttExtra_(day,worked){return day==='workday'?Math.max(0,worked-480):worked;}
function wpAttPay_(day,worked,wage){
  if(!worked)return 0;
  if(day==='weekly'||worked>720)return null;
  var amount=Number(wage);
  if(!isFinite(amount)||amount<=0)return null;
  var rate=amount/240,o=Math.max(0,worked-480)/60,h=worked/60,pay;
  if(day==='workday')pay=rate*(Math.min(2,o)*4/3+Math.min(2,Math.max(0,o-2))*5/3);
  else if(day==='rest')pay=rate*(Math.min(2,h)*4/3+Math.min(6,Math.max(0,h-2))*5/3+Math.max(0,h-8)*8/3);
  else if(day==='holiday')pay=rate*(8+Math.min(2,o)*4/3+Math.min(2,Math.max(0,o-2))*5/3);
  else throw Error('無效的出勤日別');
  return Math.round((pay+Number.EPSILON)*100)/100;
}
function wpAttConfig_(control,id,month){
  var sheet=control.getSheetByName('AttendanceSettings');
  if(!sheet)return {expectedDays:null,revision:0};
  var r=wpRows_(sheet).find(function(x){return String(x.employeeId)===id&&String(x.month)===month;});
  if(!r)return {expectedDays:null,revision:0};
  // Legacy monthlyWage column intentionally never leaves the server.
  return {expectedDays:r.expectedDays===''?null:Number(r.expectedDays),revision:Number(r.revision)||0};
}
function wpAttRecord_(row){
  if(row.dayType==='revoked')return {id:String(row.attendanceId),date:String(row.date),employeeId:String(row.employeeId),revision:Number(row.revision)||0,revoked:true};
  return {id:String(row.attendanceId),date:String(row.date),employeeId:String(row.employeeId),
    dayType:String(row.dayType),startTime:wpAttTime_(row.startTime),endTime:wpAttTime_(row.endTime),
    breakMinutes:Number(row.breakMinutes)||0,workedMinutes:Number(row.workedMinutes)||0,
    overtimeMinutes:Number(row.overtimeMinutes)||0,leaveType:String(row.leaveType||'none'),
    leaveMinutes:Number(row.leaveMinutes)||0,
    notes:wpPlainText_(row.notes),revision:Number(row.revision)||0,updatedAt:String(row.updatedAt||'')};
}
// 撤銷保留原編號與版本，正常出勤、薪資與匯出一律排除。
function wpAttRows_(book,id,includeRevoked){
  if(!book||!book.getSheetByName('Attendance'))return [];
  return wpRows_(wpSheet_(book,'Attendance')).filter(function(row){return String(row.employeeId)===id&&(includeRevoked||row.dayType!=='revoked');})
    .sort(function(a,b){return String(a.date).localeCompare(String(b.date));}).map(wpAttRecord_);
}
function wpAttEmployee_(control,id){
  var person=wsPeople_(control,false).find(function(p){return p.id===id;});
  if(!person)throw Error('請選擇有效的出勤人員');
  return person;
}
function wpAttendanceLoad(payload,token){
  var verified=wpFieldAccess_(token);
  var m=wpMonth_(payload&&payload.month),control=wsBook_(),id=String(payload&&payload.employeeId||'');
  var fixed=wpFixedTarget_(token,control,id);wpCoreRoleGuard_(token,control,'attendance.read.self',id);wpAttEmployee_(control,id);
  return wpAttReadAuthorized_(control,m,id,payload.actualOnly===true,token,verified,fixed);
}
// 私有讀取：呼叫者已驗證身分、固定人員、有效名冊與 attendance.read.self；匯出守衛仍在此重驗。
function wpAttReadAuthorized_(control,m,id,actualOnly,token,verified,fixed,meta,timing){
  var started=Date.now(),canExportExcel=wpExcelExportAllowed_(control,token,verified,fixed,meta);
  if(timing)timing.exportAccess=Date.now()-started;started=Date.now();
  var file=wpMonthFile_(control,m,false);
  if(timing)timing.monthOpen=Date.now()-started;started=Date.now();
  var records=wpAttRows_(file,id,true),rows=records.filter(function(r){return !r.revoked;}),revoked={};
  records.forEach(function(r){if(r.revoked)revoked[r.date]=r.revision;});
  if(timing)timing.rows=Date.now()-started;
  var result={month:m,employeeId:id,rows:rows,canExportExcel:canExportExcel,revokedRevisions:revoked};
  if(actualOnly){result.canExportBatch=canExportExcel&&wpBatchAllowed_(control,token,verified,fixed,meta)===true;return result;}
  var settings=wpAttConfig_(control,id,m);
  var schedule=wpAttSchedule_(control,id,m);
  result.expectedDays=settings.expectedDays;result.schedule={days:schedule.days,revision:schedule.revision};return result;
}

// Schedule is independent of recorded attendance and monthly payroll. A single Meta row
// per person/month avoids changing the existing AttendanceSettings schema.
function wpAttScheduleKey_(id,month){return 'attendanceSchedule:'+encodeURIComponent(id)+':'+month;}
function wpAttSchedule_(control,id,month){
 var row=wpRows_(wpSheet_(control,'Meta')).find(function(x){return x.key===wpAttScheduleKey_(id,month);});
 if(!row)return {days:{},revision:0};
 try{
  var data=JSON.parse(String(row.value));
  if(!data||!Number.isSafeInteger(data.revision)||data.revision<1||!data.days||typeof data.days!=='object')throw Error('invalid');
  return {days:wpAttScheduleValidate_(data.days,month),revision:data.revision,requestId:String(data.requestId||'')};
 }catch(error){throw Error('班表設定損毀，請管理員核對');}
}
function wpAttScheduleValidate_(days,month){
 if(!days||typeof days!=='object'||Array.isArray(days)||Object.keys(days).length>31)throw Error('班表格式無效');
 var clean={};
 Object.keys(days).sort().forEach(function(date){
  if(wpDate_(date)!==date||date.slice(0,7)!==month||WP_ATTENDANCE_DAYS.indexOf(days[date])<0)
   throw Error('班表日期或日別無效');
  clean[date]=days[date];
 });
 return clean;
}
