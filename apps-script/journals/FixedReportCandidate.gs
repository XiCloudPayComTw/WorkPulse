/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Isolated report.read gateway. Only aggregate metrics leave the server.
 */
function wpFixedReportContext_(token){
 var c=wpFixedJournalContext_('jie',token);
 if(!wpFixedJournalCan_(c,token,'report.read',null))throw Error('統計分析未授權');
 return {scope:wpFixedJournalDigest_(['workpulse:jie:report:fixed-role:v1',c.scope]),actor:c.actor};
}
function wpFixedReportPeople_(control){
 var people=wsPeople_(control,false),ids=people.map(function(p){return p.id;});
 if(ids.length>500||new Set(ids).size!==ids.length||!ids.every(wpFixedDevicePerson_))throw Error('統計名冊異常');
 return people.map(function(p){return {id:p.id,name:p.name,departmentId:''};});
}
function wpFixedReportAggregate_(journals,people,start,end){
 var allowed=new Set(people.map(function(p){return p.id;})),seen=new Set(),n=0;
 var rows=journals.filter(function(j){return allowed.has(j.employeeId)&&j.date>=start&&j.date<=end;});
 rows.forEach(function(j){
  var key=j.employeeId+':'+j.date;
  if(seen.has(key)||wpDate_(j.date)!==j.date||!Number.isSafeInteger(j.revision)||j.revision<1||!Array.isArray(j.tasks)||j.tasks.length<1||j.tasks.length>100)throw Error('統計來源資料異常');
  seen.add(key);n+=j.tasks.length;
  if(n>10000||j.tasks.some(function(t){return !Number.isFinite(t.hours)||t.hours<0||t.hours>24||WP_STATUS.indexOf(t.status)<0||typeof t.project!=='string';}))throw Error('統計來源工作異常');
 });
 var r=WorkPulseFixedReport.buildReport(rows,people,[],{startDate:start,endDate:end});
 return {count:r.count,hours:r.hours,completed:r.completed,pending:r.pending,rate:r.rate,days:r.days,byEmployee:r.byEmployee,byProject:r.byProject,byDay:r.byDay};
}
function wpFixedLabReportStatus(token){
 try{
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{var resource=wpFixedJournalLabResource_(),c=wpFixedReportContext_(token);return {companyId:'jie',mode:'isolated-report-lab',allowed:true,scope:c.scope,month:resource.month,rangeMonths:resource.books.map(function(x){return x.month;})};}
  finally{lock.releaseLock();}
 }catch(e){return {companyId:'jie',allowed:false};}
}
function wpFixedLabReportRead(token,scope,startDate,endDate){
 try{
  var resource=wpFixedJournalLabResource_(),a=wpDate_(startDate),b=wpDate_(endDate);
  if(a!==startDate||b!==endDate||a>b)throw Error('range');
  var months=wpFixedRangeMonths_(resource.books,a,b);
  var c=wpFixedReportContext_(token);if(c.scope!==scope)throw Error('scope');
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   var initial=wpFixedReportContext_(token);if(initial.scope!==scope)throw Error('scope');
   var control=wsBook_(),people=wpFixedReportPeople_(control),journals=[];
   months.forEach(function(x){if(wpFixedReportContext_(token).scope!==scope)throw Error('scope');journals=journals.concat(wsMonth_(control,x.month,null));if(journals.length>1500)throw Error('統計資料過多');});
   var result=wpFixedReportAggregate_(journals,people,a,b),current=wpFixedReportContext_(token);
   if(current.scope!==scope||current.actor!==initial.actor||JSON.stringify(people)!==JSON.stringify(wpFixedReportPeople_(control)))throw Error('permission');
   return {companyId:'jie',scope:scope,month:resource.month,startDate:a,endDate:b,report:result};
  }finally{lock.releaseLock();}
 }catch(e){throw Error('統計分析未授權或資料未確認');}
}
