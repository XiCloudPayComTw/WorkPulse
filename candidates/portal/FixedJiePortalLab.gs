/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Single Jie test deployment, common device/role state, module-local resource adapters.
 */
function doGet(e){
 var view=e&&e.parameter&&e.parameter.view;
 if(view==='portal'||view==='owner-portal'){var d=wpFixedDeviceContext_(),owner=view==='owner-portal';if(owner)wpFixedDeviceOwner_(d);return HtmlService.createHtmlOutput(WP_FIXED_PORTAL_HTML_.replace('WP_FIXED_PORTAL_SCOPE',d.scope).replace('WP_FIXED_PORTAL_OWNER',owner?'true':'false').replace('WP_FIXED_PORTAL_URL',wpFixedPortalUrl_()).replace('WP_FIXED_PEER_URL',wpFixedPeerUrl_('WP_FIXED_LAB_DIAN_PORTAL_URL'))).setTitle('WorkPulse 潔而樂隔離入口');}
 if(view==='journal'||view==='owner-journal'||view==='report'||view==='owner-report')return WP_FIXED_PORTAL_Journal_.page(e);
 if(view==='attendance'||view==='owner-attendance')return WP_FIXED_PORTAL_Attendance_.page(e);
 if(view==='artwork'||view==='owner-artwork')return WP_FIXED_PORTAL_Artwork_.page(e);
 if(view==='owner-journal-audit')return WP_FIXED_PORTAL_Journal_.page({parameter:{view:'owner-audit'}});
 if(view==='owner-attendance-audit')return WP_FIXED_PORTAL_Attendance_.page({parameter:{view:'owner-audit'}});
 return wpFixedPortalBasePage_(e);
}

function wpFixedLabPortalStatus(token,service){
 var perf=wpFixedPortalPerf_('portal-status');
 try{return wpFixedPortalSnapshotRead_(function(){
  var out=wpFixedPortalStatusLive_(token,perf,service);return out;
 });}catch(e){perf.result('unconfirmed');return {companyId:'jie',allowed:false};}finally{perf.finish();}
}
function wpFixedPortalStatusLive_(token,perf,service){
 try{
  var d=wpFixedDeviceContext_(),owner=token===null,person=null;
  if(owner)wpFixedDeviceOwner_(d);else person=wpFixedDeviceIdentity_(token).employeeId;
  perf.mark('identity');
  var roleBefore=wpFixedRoleText_(),rosterBefore=JSON.stringify(wsPeople_(wsBook_(),true));
  perf.mark('initial-role-roster');
  var all=service===undefined||service===null;
  if(!all&&['attendance','journal-write','journal-read','report','artwork','permissions','audit','settings'].indexOf(service)<0)throw Error('service');
  var j={allowed:false},a={allowed:false},r={allowed:false},art=null;
  if(all||service==='journal-read'||service==='journal-write'||service==='audit'){j=wpFixedLabJournalStatus(token);perf.mark('journal-status');}
  if(all||service==='attendance'||service==='audit'){a=wpFixedLabAttendanceStatus(token);perf.mark('attendance-status');}
  if(all||service==='report'){r=wpFixedLabReportStatus(token);perf.mark('report-status');}
  if(all||service==='artwork'){try{art=wpFixedLabArtworkStatus(token);}catch(e){}perf.mark('artwork-status');}
  function grant(service,allowed){return {companyId:'jie',service:service,owner:owner,allowed:allowed===true};}
  var grants=[grant('attendance',a.allowed&&a.canReadIds.length>0),grant('journal-write',j.allowed&&j.canWriteIds.length>0),grant('journal-read',j.allowed&&j.canReadIds.length>0),grant('report',r.allowed),grant('artwork',art&&art.companyId==='jie'),grant('permissions',owner),grant('audit',owner&&(a.allowed||j.allowed)),grant('settings',false)];
  if(!all)grants=grants.filter(function(g){return g.service===service;});
  // Explicit owner verification, or same active device identity after every module status call.
  if(owner)wpFixedDeviceOwner_(wpFixedDeviceContext_());else if(wpFixedDeviceIdentity_(token).employeeId!==person)throw Error('identity');
  if(wpFixedDeviceContext_().scope!==d.scope||wpFixedRoleText_()!==roleBefore||JSON.stringify(wsPeople_(wsBook_(),true))!==rosterBefore)throw Error('scope or roles changed');
  perf.mark('final-recheck');perf.result('confirmed');
  return {companyId:'jie',mode:'isolated-jie-portal',allowed:true,employeeId:person,owner:owner,deviceScope:d.scope,grants:grants};
 }catch(e){return {companyId:'jie',allowed:false};}
}

function wpFixedPortalUrl_(){
 var p=PropertiesService.getScriptProperties();
 var configured=String(p.getProperty('WP_FIXED_LAB_PORTAL_URL')||'').trim();
 var url=configured||String(ScriptApp.getService().getUrl()||'').trim();
 var match=url.match(/^https:\/\/script\.google\.com\/(?:macros\/(?:u\/[0-9]+\/)?|a\/[A-Za-z0-9.-]+\/macros\/|a\/macros\/[A-Za-z0-9.-]+\/)s\/([A-Za-z0-9_-]+)\/(exec|dev)$/);
 if(!match||(configured&&match[2]!=='exec'))throw Error('隔離部署網址未確認');
 return 'https://script.google.com/macros/s/'+match[1]+'/'+match[2];
}

/** Read-only, explicit owner, tests configuration and actual guarded sheet reads.
 * No production data, credentials, workbook IDs, row content or mutation.
 */
function wpFixedLabPortalReadiness(token){
 var perf=wpFixedPortalPerf_('portal-readiness');
 try{return wpFixedPortalSnapshotRead_(function(){return wpFixedPortalReadinessLive_(token,perf);});}catch(e){perf.result('unconfirmed');return {companyId:'jie',ready:false,reason:'configuration-unconfirmed'};}finally{perf.finish();}
}
function wpFixedPortalReadinessLive_(token,perf){
 try{
  if(token!==null)throw Error('owner');
  var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);perf.mark('identity');
  var lock=LockService.getScriptLock();lock.waitLock(20000);perf.mark('lock-wait');
  try{
   wpFixedDeviceOwner_(wpFixedDeviceContext_());
   var p=PropertiesService.getScriptProperties(),flags=['WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES','WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES','WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES','WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED'];
   function readOnly(){return flags.every(function(k){return p.getProperty(k)==='false';});}
   if(!readOnly()){perf.result('test-writes-not-disabled');return {companyId:'jie',ready:false,reason:'test-writes-not-disabled'};}perf.mark('readonly-flags');
   var modules=[WP_FIXED_PORTAL_Journal_,WP_FIXED_PORTAL_Attendance_,WP_FIXED_PORTAL_Artwork_];
   function resources(){return modules.map(function(m){return m.resource();});}
   var before=resources(),ids=[];before.forEach(function(group){group.forEach(function(x){ids.push(x.id);});});
   if(ids.length<3||ids.length>25||new Set(ids).size!==ids.length){perf.result('overlapping-test-resources');return {companyId:'jie',ready:false,reason:'overlapping-test-resources'};}
   perf.mark('resource-config');
   var n=modules.map(function(m,i){var count=m.inspect();perf.mark(['journal-inspect','attendance-inspect','artwork-inspect'][i]);return count;});
   var roster=wsPeople_(wsBook_(),false);if(!roster.length||roster.length>50)throw Error('roster');
   wpFixedDeviceOwner_(wpFixedDeviceContext_());
   if(!readOnly()||JSON.stringify(resources())!==JSON.stringify(before)||wpFixedDeviceContext_().scope!==d.scope)throw Error('changed');
   perf.mark('final-recheck');perf.result('confirmed');
   return {companyId:'jie',ready:true,mode:'isolated-readiness',journalBooks:n[0],attendanceBooks:n[1],artworkBooks:n[2],activePeople:roster.length,testWritesDisabled:true};
  }finally{lock.releaseLock();}
 }catch(e){return {companyId:'jie',ready:false,reason:'configuration-unconfirmed'};}
}

/** A server-configured peer deployment link, never includes credentials. */
function wpFixedPeerUrl_(property){
 var url=String(PropertiesService.getScriptProperties().getProperty(property)||'');
 if(!url)return '';
 if(!/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9.-]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec$/.test(url))return '';
 if(url===String(ScriptApp.getService().getUrl()||''))return '';
 return url;
}

// Timings only: fixed step labels, no identities, tokens, configuration or row content.
function wpFixedPortalPerf_(operation){
 var start=Date.now(),last=start,steps={},phase='start',result='unconfirmed';
 return {
  mark:function(name){var now=Date.now();steps[name]=Math.max(0,now-last);last=now;phase=name;},
  result:function(value){result=value;},
  finish:function(){try{console.log('WP_PERF '+JSON.stringify({version:1,operation:operation,result:result,lastCompleted:phase,stepsMs:steps,remainingMs:Math.max(0,Date.now()-last),totalMs:Math.max(0,Date.now()-start)}));}catch(e){}}
 };
}
