/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private fixed-person artwork gateway. No production RPC or deployment import.
 * Explicit owner route (token null) or v3 employee route; never fallback from a bad token.
 */
function wpFixedArtworkConfig_(companyId,token){
 var d=wpFixedDeviceContext_(),p=d.cfg.props,site=wpConfig_();
 if(companyId!=='jie'||p.getProperty('WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED')!=='true')throw Error('美工尚未授權');
 var actor,canWrite=false;
 if(token===null){
  wpFixedDeviceOwner_(d);actor='owner:'+d.owner;canWrite=true;
 }else{
  var identity=wpFixedPersonPermissionIdentity_(token);
  if(!wpFixedRoleAuthorize_(token,{companyId:'jie',capability:'artwork.read',targetEmployeeId:null}).allowed)throw Error('美工尚未授權');
  actor='employee:'+identity.employeeId;
  canWrite=wpFixedRoleAuthorize_(token,{companyId:'jie',capability:'artwork.write',targetEmployeeId:null}).allowed;
 }
 var id=String(p.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||'').trim(),ns=String(p.getProperty('WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE')||'');
 if(!id||id===site.sheetId||!/^[a-f0-9]{32}$/.test(ns))throw Error('美工工作簿範圍不符');
 var scope=wpArtworkCandidateDigest_(JSON.stringify(['workpulse:jie:artwork:fixed-role:v1',d.scope,id,ns,actor]));
 return {id:id,namespace:ns,scope:scope,actor:actor,writesEnabled:canWrite&&p.getProperty('WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED')==='true'};
}
// Only a dedicated test event workbook, never the control sheet or registered month files.
// The explicit namespace marker distinguishes this candidate from older Google-employee labs.
function wpFixedArtworkResource_(c){
 var control=wsBook_();
 if(wpRows_(wpSheet_(control,'MonthIndex')).some(function(r){return String(r.spreadsheetId)===c.id;}))throw Error('不可使用工作日誌月檔');
 var book=SpreadsheetApp.openById(c.id),names=book.getSheets().map(function(s){return s.getName();}).sort();
 if(JSON.stringify(names)!==JSON.stringify(['ArtworkEvents','LabGuard']))throw Error('非專用美工測試工作簿');
 var guard=book.getSheetByName('LabGuard'),sheet=book.getSheetByName('ArtworkEvents');
 if(guard.getLastRow()!==1||guard.getLastColumn()!==1||guard.getRange(1,1,1,1).getValues()[0][0]!=='workpulse:jie:artwork:fixed-role:v1:'+c.namespace||guard.getRange(1,1,1,1).getFormulas()[0][0])throw Error('美工隔離標記不符');
 var n=sheet.getLastRow();
 if(n<1||n>WorkPulseArtworkServer.ARTWORK_EVENT_LIMIT+1||sheet.getLastColumn()!==1||sheet.getRange(1,1,1,1).getValues()[0][0]!=='workpulse:jie:artwork:events:v1')throw Error('美工流水格式不符');
 for(var i=0;i<n;i+=100)if(sheet.getRange(i+1,1,Math.min(100,n-i),1).getFormulas().some(function(r){return r[0];}))throw Error('美工流水不得含公式');
 return {id:c.id,sheet:sheet,control:control};
}
function wpFixedArtworkStatus_(companyId,token){
 try{var c=wpFixedArtworkConfig_(companyId,token);return {companyId:'jie',mode:'fixed-role-candidate',allowed:true,writesEnabled:c.writesEnabled,scope:c.scope};}
 catch(e){return {companyId:'jie',mode:'fixed-role-candidate',allowed:false,writesEnabled:false};}
}
function wpFixedArtworkService_(companyId,token,scope){
 var initial=wpFixedArtworkConfig_(companyId,token),resource=null;
 if(scope!==initial.scope)throw Error('美工範圍不符');
 function current(){
  var c=wpFixedArtworkConfig_(companyId,token);
  if(c.scope!==initial.scope)throw Error('美工範圍已變更');
  return c;
 }
 return WorkPulseArtworkServer.createArtworkService({
  authorize:function(){return current().actor;},
  withLock:function(fn){var lock=LockService.getScriptLock();lock.waitLock(20000);try{current();return fn();}finally{lock.releaseLock();}},
  readEvents:function(){var c=current();resource=wpFixedArtworkResource_(c);current();return wpArtworkCandidateReadRows_(resource.sheet,resource.sheet.getLastRow()-1);},
  appendEvent:function(event){
   var c=current();
   if(!resource||resource.id!==c.id||c.actor!==event.actor||!c.writesEnabled)throw Error('美工寫入未授權');
   if(wpFieldPause_(resource.control))throw Error('維護中，暫停美工儲存');
   c=current();if(!c.writesEnabled||c.actor!==event.actor)throw Error('美工寫入未授權');
   resource.sheet.appendRow([JSON.stringify(event)]);SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
function wpFixedArtworkRead_(companyId,token,scope){
 var r=wpFixedArtworkService_(companyId,token,scope).read({companyId:companyId});
 if(wpFixedArtworkConfig_(companyId,token).scope!==scope)throw Error('美工範圍已變更');
 return Object.assign({scope:scope},r);
}
function wpFixedArtworkExecute_(companyId,token,scope,input){
 var r=wpFixedArtworkService_(companyId,token,scope).execute({companyId:companyId},input,{structured:true});
 if(wpFixedArtworkConfig_(companyId,token).scope!==scope)throw Error('美工範圍已變更');
 // Preserve structured rejection rather than labeling it as committed.
 return Object.assign({kind:'committed',scope:scope},r);
}
