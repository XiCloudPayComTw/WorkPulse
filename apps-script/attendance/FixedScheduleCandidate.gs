/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Owner-only isolated schedule store; no changes to actual attendance or wages.
 */
var WP_FIXED_SCHEDULE_PROPERTY_='WP_FIXED_LAB_ATTENDANCE_SCHEDULE_V1';
function wpFixedScheduleScope_(){
 var d=wpFixedDeviceContext_(),r=wpFixedAttendanceLabResource_();
 return wpFixedAttendanceDigest_(['workpulse:jie:attendance:schedule:v1',d.scope,r]);
}
function wpFixedScheduleState_(){
 var scope=wpFixedScheduleScope_(),raw=PropertiesService.getScriptProperties().getProperty(WP_FIXED_SCHEDULE_PROPERTY_);
 var state=raw===null?{version:1,scope:scope,events:[]}:JSON.parse(raw);
 if(!state||Object.keys(state).sort().join(',')!=='events,scope,version'||state.version!==1||state.scope!==scope||!Array.isArray(state.events)||state.events.length>64||(raw&&raw.length>8000))throw Error('班表狀態無法確認');
 var records=new Map(),requests=new Set(),resource=wpFixedAttendanceLabResource_();
 state.events.forEach(function(e){
  if(!e||Object.keys(e).sort().join(',')!=='actor,at,days,employeeId,month,requestId,revision'||!wpFixedDevicePerson_(e.employeeId)||!resource.books.some(function(x){return x.month===e.month;})||typeof e.requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(e.requestId)||requests.has(e.requestId)||typeof e.actor!=='string'||!e.actor.startsWith('owner:')||!Number.isFinite(Date.parse(e.at)))throw Error('班表索引損毀');
  var key=wpAttScheduleKey_(e.employeeId,e.month),prior=records.get(key),days=wpAttScheduleValidate_(e.days,e.month);
  if(JSON.stringify(days)!==JSON.stringify(e.days)||e.revision!==(prior?prior.revision:0)+1)throw Error('班表版本損毀');
  requests.add(e.requestId);records.set(key,e);
 });
 return {raw:raw,state:state,records:records};
}
function wpFixedScheduleMetaRows_(){
 return Array.from(wpFixedScheduleState_().records.entries()).map(function(pair){var e=pair[1];return {key:pair[0],value:JSON.stringify({days:e.days,revision:e.revision,requestId:e.requestId})};});
}
function wpFixedScheduleOwner_(token,scope){
 if(token!==null)throw Error('僅最高管理員可管理班表');
 var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);
 var c=wpFixedAttendanceContext_('jie',null);
 if(c.scope!==scope)throw Error('班表範圍不符');
 return 'owner:'+d.owner;
}
function wpFixedLabAttendanceScheduleSave(token,scope,input){
 try{return wpFixedScheduleSave_(token,scope,input);}catch(e){throw Error('班表儲存未確認，請保留原請求並核對');}
}
function wpFixedScheduleSave_(token,scope,input){
  var actor=wpFixedScheduleOwner_(token,scope);
  if(!input||Object.keys(input).sort().join(',')!=='days,employeeId,expectedRevision,month,requestId'||!wpFixedDevicePerson_(input.employeeId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||typeof input.requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(input.requestId))throw Error('班表格式不符');
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   if(wpFixedScheduleOwner_(token,scope)!==actor||PropertiesService.getScriptProperties().getProperty('WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES')!=='true'||wpFieldPause_(wsBook_()))throw Error('班表停寫');
   if(!wpFixedAttendanceLabResource_().books.some(function(x){return x.month===input.month;}))throw Error('月份不符');
   wpAttEmployee_(wsBook_(),input.employeeId);
   var days=wpAttScheduleValidate_(input.days,input.month),s=wpFixedScheduleState_(),key=wpAttScheduleKey_(input.employeeId,input.month),old=s.records.get(key),prior=s.state.events.find(function(e){return e.requestId===input.requestId;});
   if(prior){
    if(prior!==old||prior.actor!==actor||prior.employeeId!==input.employeeId||prior.month!==input.month||prior.revision!==input.expectedRevision+1||JSON.stringify(prior.days)!==JSON.stringify(days))throw Error('原班表請求不符');
    return {ok:true,deduplicated:true,scope:scope,schedule:{days:days,revision:prior.revision}};
   }
   if((old?old.revision:0)!==input.expectedRevision||s.state.events.length>=64)throw Error('班表版本衝突或容量達上限');
   var e={actor:actor,at:new Date().toISOString(),days:days,employeeId:input.employeeId,month:input.month,requestId:input.requestId,revision:input.expectedRevision+1};
   s.state.events.push(e);var text=JSON.stringify(s.state),p=PropertiesService.getScriptProperties();
   if(text.length>8000||wpFixedScheduleOwner_(token,scope)!==actor||p.getProperty(WP_FIXED_SCHEDULE_PROPERTY_)!==s.raw)throw Error('班表狀態已變更');
   p.setProperty(WP_FIXED_SCHEDULE_PROPERTY_,text);
   if(p.getProperty(WP_FIXED_SCHEDULE_PROPERTY_)!==text)throw Error('班表儲存未確認');
   return {ok:true,deduplicated:false,scope:scope,schedule:{days:days,revision:e.revision}};
  }finally{lock.releaseLock();}

}
