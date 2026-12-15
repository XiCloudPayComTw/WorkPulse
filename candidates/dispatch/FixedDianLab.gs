/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Separate Dian lab, property-backed test documents only.
 */
function wpFixedDianResource_(){
 var d=wpFixedDeviceContext_(),p=d.cfg.props,month=String(p.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_MONTH')||'');
 if(p.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_ENABLED')!=='true'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('工作單隔離設定不符');
 var storage=wpFixedDianSheetConfig_();
 if(storage&&Object.keys(p.getProperties()).some(function(k){return k.indexOf('WP_FIXED_DIAN_LAB_BRIEF_V1:')===0;}))throw Error('舊工作單須先完成獨立遷移核對');
 var scope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(storage?['workpulse:dian:dispatch:sheet:v1',d.scope,month,storage]:['workpulse:dian:dispatch:v1',d.scope,month]),Utilities.Charset.UTF_8).map(function(v){return ('0'+((v+256)%256).toString(16)).slice(-2);}).join('');
 return {scope:scope,month:month,props:p,storage:storage};
}
function wpFixedDianKey_(date,r){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,7)!==r.month)throw Error('工作單月份不符');
 return 'WP_FIXED_DIAN_LAB_BRIEF_V1:'+date;
}
function wpFixedDianService_(){
 return WorkPulseFixedDispatch.createFixedDispatchService({
 readIdentity:wpFixedDeviceIdentity_,
 readMemberships:function(){return WorkPulseFixedRoles.readFixedRoleMemberships(wpFixedRoleText_(),wpFixedRoleContext_());},
 readScope:function(){return wpFixedDianResource_().scope;},
 assertOwner:function(){var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);return d.owner;},
 withLock:function(fn){var lock=LockService.getScriptLock();lock.waitLock(20000);try{return fn();}finally{lock.releaseLock();}},
 readText:function(date){var r=wpFixedDianResource_();var key=wpFixedDianKey_(date,r);return r.storage?wpFixedDianSheetRead_(date,r):r.props.getProperty(key);},
 replaceText:function(date,expected,text){
  var r=wpFixedDianResource_(),key=wpFixedDianKey_(date,r);
  if(r.props.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_WRITES')!=='true')throw Error('工作單停寫');
  if(r.storage)return wpFixedDianSheetReplace_(date,expected,text,r);
  if(r.props.getProperty(key)!==expected||encodeURIComponent(text).length>8000)throw Error('工作單停寫、版本或測試容量不符');
  r.props.setProperty(key,text);return r.props.getProperty(key)===text;
 }
 });
}
function wpFixedDianDispatchStatus(token){
 try{var r=wpFixedDianResource_(),s=wpFixedDianService_().status(token);if(!s.allowed)return {companyId:'dian',allowed:false};return Object.assign({},s,{month:r.month,canWrite:s.canWrite&&r.props.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_WRITES')==='true'});}catch(e){return {companyId:'dian',allowed:false};}
}
function wpFixedDianDispatchRead(token,scope,date){
 try{var r=wpFixedDianResource_();wpFixedDianKey_(date,r);return Object.assign({scope:scope},wpFixedDianService_().read(token,scope,date));}catch(e){throw Error('工作單讀取未確認');}
}
function wpFixedDianDispatchSave(token,scope,input){
 try{var r=wpFixedDianResource_();if(r.props.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_WRITES')!=='true')throw Error('pause');wpFixedDianKey_(input.draft.date,r);return Object.assign({scope:scope},wpFixedDianService_().save(token,scope,input));}catch(e){throw Error('工作單儲存未確認，請保留原請求');}
}

function wpFixedDianDispatchHistory(token,scope,month){
 try{
  var r=wpFixedDianResource_();if(r.month!==month||r.scope!==scope)throw Error('scope');
  var service=wpFixedDianService_(),s=service.status(token);if(!s.allowed||s.scope!==scope)throw Error('permission');
  var records=[],parts=month.split('-').map(Number),last=new Date(Date.UTC(parts[0],parts[1],0)).getUTCDate();
  for(var n=1;n<=last;n++){var date=month+'-'+String(n).padStart(2,'0'),v=service.read(token,scope,date);if(v.revision)records.push({date:date,location:v.draft.location,duration:v.draft.duration,taskCount:v.draft.tasks.length,revision:v.revision,updatedAt:v.updatedAt});}
  var current=service.status(token);if(!current.allowed||current.scope!==scope)throw Error('permission');
  return {companyId:'dian',version:1,scope:scope,month:month,records:records.reverse()};
 }catch(e){throw Error('工作單歷史未確認');}
}
function doGet(e){
 var view=e&&e.parameter&&e.parameter.view;
 if(view!=='dispatch'&&view!=='owner-dispatch')return wpFixedDianBasePage_(e);
 wpFixedDianResource_();var d=wpFixedDeviceContext_(),owner=view==='owner-dispatch';if(owner)wpFixedDeviceOwner_(d);
 return HtmlService.createHtmlOutput(WP_FIXED_DIAN_DISPATCH_HTML.replace('WP_FIXED_DIAN_DISPATCH_SCOPE',d.scope).replace('WP_FIXED_DIAN_DISPATCH_OWNER',owner?'true':'false').replace('WP_FIXED_PEER_URL',wpFixedPeerUrl_('WP_FIXED_DIAN_LAB_JIE_PORTAL_URL'))).setTitle('點石成金 工作交代隔離驗收');
}

/** A server-configured peer deployment link, never includes credentials. */
function wpFixedPeerUrl_(property){
 var url=String(PropertiesService.getScriptProperties().getProperty(property)||'');
 if(!url)return '';
 if(!/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(url))return '';
 if(url===String(ScriptApp.getService().getUrl()||''))return '';
 return url;
}

function wpFixedDianReadiness(token){
 try{
  if(token!==null)throw Error('owner');
  var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   var r=wpFixedDianResource_();
   if(!r.storage||r.props.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_WRITES')!=='false')return {companyId:'dian',ready:false,reason:'sheet-readonly-required'};
   var rows=wpFixedDianSheetRows_(r),people=wsPeople_(wsBook_(),false);
   if(!people.length||people.length>50)throw Error('roster');
   rows.records.forEach(function(parts,date){
    var obj=JSON.parse(parts.map(function(p){return p.text;}).join(''));
    if(obj.companyId!=='dian'||obj.scope!==r.scope||obj.date!==date||obj.version!==1||!Array.isArray(obj.events)||obj.events.length<1||obj.events.length>20)throw Error('document envelope');
   });
   var fresh=wpFixedDianResource_();wpFixedDeviceOwner_(wpFixedDeviceContext_());
   if(fresh.scope!==r.scope||fresh.props.getProperty('WP_FIXED_DIAN_LAB_DISPATCH_WRITES')!=='false'||wpFixedDeviceContext_().scope!==d.scope)throw Error('changed');
   return {companyId:'dian',ready:true,mode:'isolated-readiness',month:r.month,documents:rows.records.size,activePeople:people.length,testWritesDisabled:true};
  }finally{lock.releaseLock();}
 }catch(e){return {companyId:'dian',ready:false,reason:'configuration-unconfirmed'};}
}
