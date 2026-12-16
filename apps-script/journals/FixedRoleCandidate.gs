/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Fixed-person journal read gateway and locked write preparation.
 * Not included in production GAS or public RPC. Does not write journal rows.
 */
function wpFixedJournalContext_(companyId,token){
 var d=wpFixedDeviceContext_(),site=wpConfig_();
 if(companyId!=='jie'||d.cfg.props.getProperty('WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED')!=='true')throw Error('工作日誌尚未授權');
 var owner=token===null,employeeId=null,actor;
 if(owner){wpFixedDeviceOwner_(d);actor='owner:'+d.owner;}
 else{var i=wpFixedPersonPermissionIdentity_(token);employeeId=i.employeeId;actor='employee:'+employeeId;}
 var scope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(['workpulse:jie:journal:fixed-role:v1',d.scope,site.sheetId,actor]),Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
 return {owner:owner,employeeId:employeeId,actor:actor,scope:scope};
}
function wpFixedJournalCan_(c,token,cap,target){
 return c.owner||wpFixedRoleAuthorize_(token,{companyId:'jie',capability:cap,targetEmployeeId:target}).allowed===true;
}
function wpFixedJournalReadTargets_(c,token,book,target){
 var people=wsPeople_(book,false),ids=people.map(function(p){return p.id;});
 if(ids.length>500||new Set(ids).size!==ids.length||!ids.every(wpFixedDevicePerson_))throw Error('工作日誌名冊異常');
 if(target!==null&&(!wpFixedDevicePerson_(target)||ids.indexOf(target)<0))throw Error('工作日誌未授權');
 if(target===null){
  if(wpFixedJournalCan_(c,token,'journal.read.all',null))return ids;
  if(c.employeeId&&wpFixedJournalCan_(c,token,'journal.read.self',c.employeeId))return [c.employeeId];
 }else if(wpFixedJournalCan_(c,token,'journal.read.all',target)||wpFixedJournalCan_(c,token,'journal.read.self',target))return [target];
 throw Error('工作日誌未授權');
}
function wpFixedJournalStatus_(companyId,token){
 try{
  var c=wpFixedJournalContext_(companyId,token),book=wsBook_(),readIds=wpFixedJournalReadTargets_(c,token,book,null);
  var writable=readIds.filter(function(id){return wpFixedJournalCan_(c,token,'journal.write.all',id)||wpFixedJournalCan_(c,token,'journal.write.self',id);});
  return {companyId:'jie',allowed:true,scope:c.scope,employeeId:c.employeeId,canReadIds:readIds,canWriteIds:writable};
 }catch(e){return {companyId:'jie',allowed:false};}
}
function wpFixedJournalRead_(companyId,token,scope,month,target){
 var c=wpFixedJournalContext_(companyId,token);
 if(scope!==c.scope)throw Error('工作日誌範圍不符');
 var m=wpMonth_(month),lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  c=wpFixedJournalContext_(companyId,token);if(scope!==c.scope)throw Error('工作日誌範圍已變更');
  var book=wsBook_(),ids=wpFixedJournalReadTargets_(c,token,book,target),allowed=new Set(ids);
  // Use actual journal reader: for a single target it filters at the row read;
  // all-company result is additionally restricted to the current active roster.
  var journals=ids.length?wsMonth_(book,m,ids.length===1?ids[0]:null).filter(function(j){return allowed.has(j.employeeId);}):[];
  c=wpFixedJournalContext_(companyId,token);if(scope!==c.scope)throw Error('工作日誌範圍已變更');
  var current=wpFixedJournalReadTargets_(c,token,book,target);
  if(JSON.stringify(ids)!==JSON.stringify(current))throw Error('工作日誌授權已變更');
  return {companyId:'jie',scope:scope,month:m,journals:journals};
 }finally{lock.releaseLock();}
}
// Real validation is run inside the same ScriptLock as role changes. Future writer
// MUST stay inside this callback and recheck assertCurrent immediately before mutation.
// This private callback contract is never exposed to RPC and currently has no writer.
function wpFixedJournalWithWrite_(companyId,token,scope,payload,commit){
 if(typeof commit!=='function'||!payload||typeof payload!=='object'||!wpFixedDevicePerson_(payload.employeeId))throw Error('工作日誌寫入格式無效');
 var target=payload.employeeId,initial=wpFixedJournalContext_(companyId,token);
 if(scope!==initial.scope)throw Error('工作日誌範圍不符');
 function assertCurrent(){
  var c=wpFixedJournalContext_(companyId,token);
  if(c.scope!==scope||c.actor!==initial.actor)throw Error('工作日誌範圍已變更');
  if(!wpFixedJournalCan_(c,token,'journal.write.all',target)&&!wpFixedJournalCan_(c,token,'journal.write.self',target))throw Error('工作日誌寫入未授權');
  var control=wsBook_();
  if(!wsPeople_(control,false).some(function(p){return p.id===target;}))throw Error('工作日誌目標未授權');
  if(wpFieldPause_(control))throw Error('維護中，暫停工作日誌儲存');
  return control;
 }
 assertCurrent();
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var control=assertCurrent(),validated=wsValidated_(payload,control);
  if(validated.employeeId!==target)throw Error('工作日誌目標已變更');
  assertCurrent();
  return commit({actor:initial.actor,employeeId:target,scope:scope,validated:validated,control:control},assertCurrent);
 }finally{lock.releaseLock();}
}
