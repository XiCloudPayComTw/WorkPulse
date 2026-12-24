/**
 * Range reading for one selected employee. Salary inputs and computed money are
 * NEVER accepted, stored, or returned by this endpoint.
 */
function wpAttendanceRange(input,token){
 var verified=wpFieldAccess_(token);
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('試算期間查詢格式錯誤');
 if(Object.prototype.hasOwnProperty.call(input,'monthlyWage')||
    Object.prototype.hasOwnProperty.call(input,'salary')||
    Object.prototype.hasOwnProperty.call(input,'overtimePay'))
   throw Error('薪資不得傳送至 Google Apps Script');
 var a=wpDate_(input.startDate),b=wpDate_(input.endDate);
 if(b<a)throw Error('結束日期不可早於開始日期');
 var start=new Date(a+'T00:00:00Z'),end=new Date(b+'T00:00:00Z');
 var span=Math.round((end.getTime()-start.getTime())/86400000)+1;
 if(span<1||span>366)throw Error('單次查詢範圍不得超過 366 天');
 var id=String(input.employeeId||''),control=wsBook_();
 if(input.batch===true)return wpBatchRead_(input,control,token,verified,a,b);
 var fixed=wpFixedTarget_(token,control,id);wpCoreRoleGuard_(token,control,'attendance.read.self',id);wpAttEmployee_(control,id);
 if(!wpExcelExportAllowed_(control,token,verified,fixed))throw Error('沒有 Excel 匯出權限，請聯絡管理員');
 if(input.authorizeOnly===true)return {authorized:true,employeeId:id,startDate:a,endDate:b};
 var months=wpMonthRange_(a,b),output=[],scheduleByMonth={};
 months.forEach(function(month){
  var file=wpMonthFile_(control,month,false);
  if(input.actualOnly!==true){var schedule=wpAttSchedule_(control,id,month);scheduleByMonth[month]={days:schedule.days,revision:schedule.revision};}
  wpAttRows_(file,id).forEach(function(row){
   if(row.date>=a&&row.date<=b){
    if(Object.prototype.hasOwnProperty.call(row,'overtimePay')||
       Object.prototype.hasOwnProperty.call(row,'monthlyWage'))
      throw Error('不允許回傳任何薪資資訊');
    output.push(row);
   }
  });
 });
 output.sort(function(x,y){return x.date.localeCompare(y.date);});
 return {employeeId:id,startDate:a,endDate:b,rows:output,recordCount:output.length,scheduleByMonth:scheduleByMonth};
}

// 批次資料僅限 unified 的已驗證持有者，或持有逐人配對憑證且另外具備整批授權的會計。
// 一般單人匯出與共用碼自行選名均無法取得跨人名冊。
function wpBatchAllowed_(control,token,verified,fixed,meta){
 if(!wpUnified_())return false;
 if(!token)return !!verified&&verified===wpConfig_().adminEmail;
 if(!fixed||!wpCodeConfig_().personal||!wpExcelPermission_(control,fixed,meta))return false;
 var raw=PropertiesService.getScriptProperties().getProperty('WORKPULSE_PAYROLL_ACCOUNTANTS');
 if(!raw)return false;
 try{
  var grant=JSON.parse(raw),cfg=wpCodeConfig_();
  return grant&&grant.company===cfg.company&&['jie','dian'].indexOf(cfg.company)>=0&&
   Array.isArray(grant.employeeIds)&&grant.employeeIds.every(function(x){return typeof x==='string'&&!!x;})&&grant.employeeIds.indexOf(fixed)>=0;
 }catch(e){return false;}
}
function wpBatchRead_(input,control,token,verified,a,b){
 if(Object.keys(input).some(function(k){return ['batch','startDate','endDate','authorizeOnly','actualOnly'].indexOf(k)<0;})||input.actualOnly!==true)throw Error('整批出勤查詢格式錯誤');
 var fixed=wpFixedPerson_(token,control);
 wpCoreRoleGuard_(token,control,'attendance.read.self',fixed);
 if(!wpBatchAllowed_(control,token,verified,fixed))throw Error('沒有整批薪資匯出權限');
 var out={batch:true,startDate:a,endDate:b,authorized:true};
 if(input.authorizeOnly===true)return out;
 var roster=new Map(),hires=new Map();
 wpRows_(wpSheet_(control,'Meta')).forEach(function(x){
  if(String(x.key).indexOf('employment:v1:')!==0)return;
  try{var hire=JSON.parse(String(x.value)).hireDate;hires.set(x.key,hires.has(x.key)?'':wpDate_(hire));}catch(e){hires.set(x.key,'');}
 });
 wsPeople_(control,true).forEach(function(p){
  if(!p.id||roster.has(p.id))throw Error('名冊有重複或空白編號，請核對');
  roster.set(p.id,{employeeId:p.id,employeeName:p.name,active:p.active,hireDate:hires.get('employment:v1:'+encodeURIComponent(p.id))||'',rows:[]});
 });
 // 各月份只讀一次。未登記者保留，離職日未建檔者交由會計人工確認。
 wpMonthRange_(a,b).forEach(function(month){
  var book=wpMonthFile_(control,month,false);
  if(!book||!book.getSheetByName('Attendance'))return;
  wpRows_(wpSheet_(book,'Attendance')).forEach(function(row){
   if(row.dayType==='revoked'||String(row.date)<a||String(row.date)>b)return;
   var p=roster.get(String(row.employeeId));
   if(!p)throw Error('有出勤紀錄未對應名冊，請管理員先核對');
   p.rows.push(wpAttRecord_(row));
  });
 });
 out.people=Array.from(roster.values()).filter(function(p){return p.rows.length||!p.hireDate||p.hireDate<=b;});
 return out;
}
