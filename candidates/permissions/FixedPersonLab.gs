/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Isolated project ONLY. No SpreadsheetApp, DriveApp, or production config.
 * SharedAccess.gs is built with lab-specific properties and private legacy RPC names.
 */
function wpConfig_(){
 var p=PropertiesService.getScriptProperties();
 if(['WORKPULSE_SHEET_ID','WORKPULSE_ADMIN_EMAIL','WORKPULSE_SHARED_ACCESS_CODE','WORKPULSE_SESSION_SIGNING_KEY','WORKPULSE_ACCESS_MODE'].some(function(k){return p.getProperty(k)!==null;}))throw Error('禁止使用正式專案');
 var owner=String(p.getProperty('WP_FIXED_LAB_OWNER')||'').trim().toLowerCase(),ns=String(p.getProperty('WP_FIXED_LAB_NAMESPACE')||'');
 if(p.getProperty('WP_FIXED_LAB_ENABLED')!=='true'||!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(owner)||!/^[a-f0-9]{32}$/.test(ns))throw Error('隔離設定不完整');
 if(String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase()!==owner)throw Error('隔離執行者不符');
 return {adminEmail:owner,sheetId:'fixed-lab:'+ns};
}
function wpUnified_(){wpConfig_();return true;}
function wsBook_(){wpConfig_();return true;}
function wsPeople_(book,all){
 wpConfig_();var raw=PropertiesService.getScriptProperties().getProperty('WP_FIXED_LAB_ROSTER');
 if(typeof raw!=='string'||raw.length>8000)throw Error('測試名冊格式不符');
 var rows=JSON.parse(raw),seen=new Set();
 if(!Array.isArray(rows)||rows.length>50)throw Error('測試名冊格式不符');
 rows.forEach(function(p){
  if(!wpFixedDeviceShape_(p,['id','name','active'])||!/^test-[A-Za-z0-9_-]{1,100}$/.test(p.id)||typeof p.name!=='string'||p.name.indexOf('測試')!==0||p.name.length>80||typeof p.active!=='boolean'||seen.has(p.id))throw Error('僅允許測試名冊');
  seen.add(p.id);
 });
 return rows.filter(function(p){return all||p.active;});
}
function wpFixedLabScopeAssert_(scope){
 wpFixedDeviceOwner_(wpFixedDeviceContext_());
 if(scope!==wpFixedRoleContext_().scope)throw Error('隔離範圍已改變');
}
function doGet(e){
 wpFixedDeviceContext_();
 if(e&&e.parameter&&e.parameter.view==='permissions'){
  wpFixedDeviceOwner_(wpFixedDeviceContext_());
  return HtmlService.createHtmlOutputFromFile('Index').setTitle('WorkPulse 固定員工權限隔離驗收');
 }
 return HtmlService.createHtmlOutput(WP_FIXED_LAB_PAIR_HTML.replace('WP_FIXED_LAB_BROWSER_SCOPE_PLACEHOLDER',wpFixedDeviceContext_().scope)).setTitle('WorkPulse 測試裝置配對');
}
function wpFixedLabRead(){return wpFixedRoleConsoleRead_();}
function wpFixedLabSave(input,scope){return wpFixedRoleConsoleSave_(input,scope);}
function wpFixedLabApprove(id,person,scope){
 try{wpFixedLabScopeAssert_(scope);return {ok:true,device:wpFixedDeviceApprove_(id,person)};}catch(e){return {ok:false,reason:'not-confirmed'};}
}
function wpFixedLabRevoke(id,person,scope){
 try{wpFixedLabScopeAssert_(scope);return {ok:true,device:wpFixedDeviceRevoke_(id,person)};}catch(e){return {ok:false,reason:'not-confirmed'};}
}
function wpFixedLabUnlock(code){wpFixedDeviceContext_();return wpAccessUnlock_(code);}
function wpFixedLabPair(person,grant){wpFixedDeviceContext_();return wpFixedDeviceRequest_(person,grant);}
function wpFixedLabCheck(token){
 try{var r=wpFixedDeviceIdentity_(token);return {ok:true,employeeId:r.employeeId,artworkRead:wpFixedRoleAuthorize_(token,{companyId:'jie',capability:'artwork.read',targetEmployeeId:null}).allowed,artworkWrite:wpFixedRoleAuthorize_(token,{companyId:'jie',capability:'artwork.write',targetEmployeeId:null}).allowed};}catch(e){return {ok:false};}
}

// Isolated browser recovery; temporary server errors never prove revocation.
function wpFixedLabResume(token,scope){
 try{
  var c=wpFixedDeviceContext_();
  if(scope!==c.scope)return {status:'scope-changed'};
  var parts=typeof token==='string'&&token.length<=100?token.split('.'):[];
  if(parts.length!==3||parts[0]!=='v3'||!wpFixedDeviceId_(parts[1])||!/^[A-Za-z0-9_-]{43}$/.test(parts[2]))return {status:'invalid'};
  var s=wpFixedDeviceState_(c),r=s.records.find(function(x){return x.id===parts[1];}),now=Date.now();
  if(!r||r.status==='revoked'||r.until<=now||!wpCodeEqual_(token,wpFixedDeviceToken_(c,r))||wpFixedDevicePeople_().indexOf(r.employeeId)<0)return {status:'invalid'};
  if(r.status==='pending')return {status:'pending',deviceId:r.id,expiresAt:r.until};
  var renewed=wpFixedDeviceRenew_(token),identity=wpFixedDeviceIdentity_(token);
  if(wpFixedDeviceContext_().scope!==scope)return {status:'scope-changed'};
  return {status:'active',deviceId:r.id,employeeId:identity.employeeId,expiresAt:renewed.expiresAt,hardExpiresAt:renewed.hardExpiresAt,artworkRead:wpFixedRoleAuthorize_(token,{companyId:'jie',capability:'artwork.read',targetEmployeeId:null}).allowed,artworkWrite:wpFixedRoleAuthorize_(token,{companyId:'jie',capability:'artwork.write',targetEmployeeId:null}).allowed};
 }catch(e){return {status:'unavailable'};}
}
