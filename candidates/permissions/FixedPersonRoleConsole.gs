/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private fixed-person role console adapter. No RPC, deployed HTML or production import.
 * WorkPulseFixedRoles is a future server-only bundle of fixed-role-server.mjs.
 */
var WP_FIXED_ROLE_PROPERTY_='WORKPULSE_FIXED_ROLE_CANDIDATE_V1';
function wpFixedRoleContext_(){
 var d=wpFixedDeviceContext_(),site=wpConfig_();
 var scope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(['workpulse:fixed-role-state:v1',d.scope,site.adminEmail]),Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
 var people=wsPeople_(wsBook_(),true).map(function(p){return {id:p.id,name:p.name,active:p.active};});
 return {scope:scope,owner:d.owner,activeEmail:String(Session.getActiveUser().getEmail()||'').trim().toLowerCase(),effectiveEmail:String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase(),people:people};
}
function wpFixedRoleText_(){
 return PropertiesService.getScriptProperties().getProperty(WP_FIXED_ROLE_PROPERTY_);
}
function wpFixedRoleStore_(){
 return WorkPulseFixedRoles.createFixedRoleStore({
  readContext:function(){wpFixedDeviceOwner_(wpFixedDeviceContext_());return wpFixedRoleContext_();},
  readText:wpFixedRoleText_,
  replaceText:function(text){wpFixedDeviceOwner_(wpFixedDeviceContext_());PropertiesService.getScriptProperties().setProperty(WP_FIXED_ROLE_PROPERTY_,text);return true;}
 });
}
function wpFixedRoleLocked_(fn,write){
 var lock=LockService.getScriptLock(),acquired=false,result;
 try{
  acquired=lock.tryLock(3000);
  if(!acquired)return {ok:false,reason:'lock-busy'};
  result=fn();
 }catch(e){result={ok:false,reason:write?'commit-unknown':'owner-or-store-required'};}
 finally{if(acquired)try{lock.releaseLock();}catch(e){result={ok:false,reason:write?'commit-unknown':'owner-or-store-required'};}}
 return result;
}
// Owner-only controller snapshot; device IDs are pairing references, never bearer tokens.
function wpFixedRoleConsoleRead_(){
 return wpFixedRoleLocked_(function(){
  wpFixedDeviceOwner_(wpFixedDeviceContext_());
  var result=wpFixedRoleStore_().readCompany();
  if(!result.ok)return result;
  result.devices=wpFixedDeviceList_();
  return result;
 },false);
}
function wpFixedRoleConsoleSave_(input,scope){
 return wpFixedRoleLocked_(function(){return wpFixedRoleStore_().saveMembership(input,scope);},true);
}
// Private role decision from current v3 identity and persistent role directory.
// For a future mutation call inside its existing ScriptLock; do not acquire a second lock here.
function wpFixedRoleAuthorize_(token,request){
 return WorkPulseFixedRoles.createFixedPersonAuthorizer({
  readIdentity:wpFixedPersonPermissionIdentity_,
  readMemberships:function(){return WorkPulseFixedRoles.readFixedRoleMemberships(wpFixedRoleText_(),wpFixedRoleContext_());}
 })(token,request);
}
