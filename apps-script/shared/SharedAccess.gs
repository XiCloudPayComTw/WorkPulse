/** v0.25.1 shared-code: manager-owned roster and signed fixed-person sessions. */
function wpCodeConfig_(){
 var p=PropertiesService.getScriptProperties();
 if(!wpUnified_()||p.getProperty('WORKPULSE_ACCESS_MODE')!=='shared-code')throw Error('公司存取碼模式未啟用');
 var cfg=wpConfig_(),effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 if(effective!==cfg.adminEmail)throw Error('雲端執行身分不符公司授權');
 var code=String(p.getProperty('WORKPULSE_SHARED_ACCESS_CODE')||''),key=String(p.getProperty('WORKPULSE_SESSION_SIGNING_KEY')||'');
 if(!/^[A-Za-z0-9_-]{24,128}$/.test(code)||!/^[A-Za-z0-9_-]{43,128}$/.test(key)||code===key)
  throw Error('公司存取碼尚未安全設定');
 var pairing=String(p.getProperty('WORKPULSE_PAIRING_MODE')||'');
 if(pairing&&pairing!=='personal-v1')throw Error('員工配對模式設定無效');
 var roleMode=String(p.getProperty('WORKPULSE_ROLE_MODE')||''),company=String(p.getProperty('WORKPULSE_COMPANY_ID')||'');
 if(roleMode&&(roleMode!=='core-v1'||pairing!=='personal-v1'||['jie','dian'].indexOf(company)<0))throw Error('正式角色模式設定無效');
 if(pairing==='personal-v1'&&(typeof cfg.sheetId!=='string'||!cfg.sheetId))throw Error('配對資料庫範圍無效');
 var scope=pairing==='personal-v1'?wpCodeHmac_('workpulse:personal-scope:'+JSON.stringify([cfg.sheetId,company]),key):'';
 return {props:p,code:code,key:key,personal:pairing==='personal-v1',roleMode:roleMode,company:company,scope:scope};
}
function wpCodeHmac_(value,key){
 return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value,key)).replace(/=+$/,'');
}
function wpCodeEqual_(a,b){
 var diff=a.length^b.length,n=Math.max(a.length,b.length);
 for(var i=0;i<n;i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);
 return diff===0;
}
function wpCodeSignature_(body,cfg){
 // Rotating either secret revokes all previous sessions.
 return wpCodeHmac_('workpulse:fixed-person-session:'+body+':'+cfg.code+(cfg.personal?':personal-v1:'+cfg.scope:''),cfg.key);
}
/** 正式配對候選：一次性、指定員工的配對碼，不新增公開 RPC。
 * 僅公司持有者從私人 GAS 編輯器執行準備；員工沿用既有登入表單。
 * 配對狀態由同一 ScriptLock 保護，僅保存摘要及短效 grant，不保存業務資料。
 */
function wpPersonalPairingState_(cfg,now){
 var raw=cfg.props.getProperty('WORKPULSE_PERSONAL_PAIRING_STATE'),state=raw?JSON.parse(raw):{pending:null,grants:{}};
 if(!state||!state.grants||typeof state.grants!=='object'||Array.isArray(state.grants)||Object.keys(state.grants).length>25)throw Error('員工配對狀態異常');
 function validId(id){return typeof id==='string'&&id.length>0&&id.length<=120;}
 var p=state.pending;
 if(p!==null&&(!p||!validId(p.personId)||!Number.isSafeInteger(p.until)||!/^[A-Za-z0-9_-]{43}$/.test(p.digest||'')))throw Error('員工配對狀態異常');
 if(p&&p.until<=now)state.pending=null;
 Object.keys(state.grants).forEach(function(k){
  var g=state.grants[k];
  if(!/^[a-f0-9]{32}$/.test(k)||!g||!validId(g.personId)||!Number.isSafeInteger(g.until))throw Error('員工配對狀態異常');
  if(g.until<=now)delete state.grants[k];
 });
 return state;
}
/** 個別裝置工作階段清冊。只保存 nonce、員工 ID、時間及撤權狀態，不保存 bearer token。
 * 40 筆與 8000 UTF-8 bytes 雙重上限，低於 Script Properties 單值容量。
 * 所有清冊異動使用原 ScriptLock；讀取不清理、不寫入。
 */
function wpPersonalDevices_(cfg,now){
 var raw=cfg.props.getProperty('WORKPULSE_PERSONAL_DEVICES'),records=raw?JSON.parse(raw):{};
 if(!records||typeof records!=='object'||Array.isArray(records)||Object.keys(records).length>40)throw Error('裝置清冊異常');
 Object.keys(records).forEach(function(nonce){
  var d=records[nonce];
  if(!/^[a-f0-9]{32}$/.test(nonce)||!d||typeof d.personId!=='string'||!d.personId||d.personId.length>120||
   !Number.isSafeInteger(d.createdAt)||!Number.isSafeInteger(d.grantUntil)||!Number.isSafeInteger(d.expiresAt)||
   !Number.isSafeInteger(d.revokedAt)||d.createdAt<=0||d.createdAt>now||d.grantUntil<d.createdAt||
   d.expiresAt<d.createdAt+30*86400000||d.expiresAt>d.createdAt+365*86400000||d.expiresAt>now+30*86400000||
   (d.previousExpiresAt!==undefined&&(!Number.isSafeInteger(d.previousExpiresAt)||d.previousExpiresAt<d.createdAt+30*86400000||d.previousExpiresAt>=d.expiresAt))||d.revokedAt<0||d.revokedAt>now||
   (d.revokedAt&&d.revokedAt<d.createdAt))throw Error('裝置清冊異常');
  if(d.expiresAt<=now||(d.revokedAt&&d.grantUntil<=now))delete records[nonce];
 });
 return records;
}
function wpPersonalDevicesSave_(cfg,records){
 var raw=JSON.stringify(records),bytes=encodeURIComponent(raw).replace(/%[0-9A-F]{2}/g,'x').length;
 if(Object.keys(records).length>40||bytes>8000)throw Error('裝置清冊容量不足，請管理員撤銷不再使用的裝置');
 cfg.props.setProperty('WORKPULSE_PERSONAL_DEVICES',raw);
}
/** 私人 GAS 編輯器管理：只供持有者查詢，不輸出 token、秘密或業務資料。 */
function wpListPersonalDevices_(){
 wpPrimaryOwnerAssert_();
 var cfg=wpCodeConfig_();if(!cfg.personal)throw Error('尚未啟用逐人配對模式');
 var records=wpPersonalDevices_(cfg,Date.now());
 return Object.keys(records).filter(function(k){return !records[k].revokedAt;}).map(function(k){
  var d=records[k];return {deviceId:k,personId:d.personId,createdAt:d.createdAt,expiresAt:d.expiresAt};
 });
}
/** 私人編輯器撤權：先設 WORKPULSE_DEVICE_TARGET 為清冊 ID。
 * 保留短期撤權記號至原 grant 到期，禁止以原配對 grant 重新綁定。
 */
function wpRevokePersonalDevice_(deviceId){
 wpPrimaryOwnerAssert_();
 var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{
  wpPrimaryOwnerAssert_();var cfg=wpCodeConfig_(),now=Date.now();
  if(!cfg.personal)throw Error('尚未啟用逐人配對模式');
  var id=String(deviceId===undefined?cfg.props.getProperty('WORKPULSE_DEVICE_TARGET')||'':deviceId);
  if(!/^[a-f0-9]{32}$/.test(id))throw Error('請指定有效裝置');
  var records=wpPersonalDevices_(cfg,now),d=records[id];
  if(!d)return {revoked:false};
  if(!d.revokedAt){d.revokedAt=now;wpPersonalDevicesSave_(cfg,records);}
  return {revoked:true,deviceId:id};
 }finally{lock.releaseLock();}
}
/** DP：正式核心角色的第一階段，只授予已接線的本人日誌與出勤權限。
 * 不接受前端傳入角色、公司、verified 或管理員旗標。跨人讀寫及美工/工作交代仍沿用原拒絕。
 * 角色組合取聯集，直接授權也須符合讀寫依賴。設定不存在或損毀時拒絕。
 */
function wpCoreRoleKeys_(company,roles,grants){
 var self=['journal.read.self','journal.write.self','attendance.read.self','attendance.write.self'];
 var catalog=company==='dian'?['dispatch.read','dispatch.write']:self.concat(['design.read','design.write']);
 var templates=company==='dian'?{'dispatch-viewer':['dispatch.read'],'dispatch-editor':catalog}:{staff:self,'journal-editor':self.slice(0,2),'attendance-editor':self.slice(2),'core-viewer':['journal.read.self','attendance.read.self'],'design-viewer':['design.read'],'design-editor':['design.read','design.write']};
 if(['jie','dian'].indexOf(company)<0||!Array.isArray(roles)||!Array.isArray(grants)||roles.length>Object.keys(templates).length||grants.length>catalog.length||
    new Set(roles).size!==roles.length||new Set(grants).size!==grants.length)throw Error('核心角色設定無效');
 var keys=new Set();
 roles.forEach(function(role){if(typeof role!=='string'||!Object.prototype.hasOwnProperty.call(templates,role))throw Error('核心角色不存在');templates[role].forEach(function(k){keys.add(k);});});
 grants.forEach(function(k){if(catalog.indexOf(k)<0)throw Error('核心授權不存在');keys.add(k);});
 if((keys.has('journal.write.self')&&!keys.has('journal.read.self'))||(keys.has('attendance.write.self')&&!keys.has('attendance.read.self'))||(keys.has('dispatch.write')&&!keys.has('dispatch.read'))||(keys.has('design.write')&&!keys.has('design.read')))throw Error('寫入權限須包含對應讀取權限');
 return Array.from(keys);
}
function wpCoreRoleProperty_(cfg,id){
 return 'WORKPULSE_CORE_ROLE_'+wpCodeHmac_('workpulse:core-role:'+cfg.scope+':'+id,cfg.key);
}
function wpCoreRoleRead_(cfg,id){
 var raw=cfg.props.getProperty(wpCoreRoleProperty_(cfg,id));
 if(!raw)return null;
 var row=JSON.parse(raw);
 if(!row||row.company!==cfg.company||row.personId!==id||typeof row.active!=='boolean'||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('核心角色資料異常');
 return {row:row,keys:wpCoreRoleKeys_(row.company,row.roles,row.grants)};
}
/** 持有者在私人編輯器以 JSON 設定單一員工角色，使用 revision 防止舊設定覆寫。 */
function wpSaveCoreRole_(roleInput){
 wpPrimaryOwnerAssert_();var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{
  wpPrimaryOwnerAssert_();var cfg=wpCodeConfig_();
  if(cfg.roleMode!=='core-v1')throw Error('核心角色模式未啟用');
  var input=roleInput===undefined?JSON.parse(cfg.props.getProperty('WORKPULSE_CORE_ROLE_INPUT')||'null'):roleInput;
  if(!input||Object.keys(input).sort().join(',')!=='active,expectedRevision,grants,personId,roles'||typeof input.personId!=='string'||!input.personId||input.personId.length>120||typeof input.active!=='boolean'||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw Error('核心角色輸入無效');
  wpCoreRoleKeys_(cfg.company,input.roles,input.grants);
  if(!wsPeople_(wsBook_(),false).some(function(p){return p.id===input.personId;}))throw Error('員工不存在或已停用');
  var prior=wpCoreRoleRead_(cfg,input.personId),revision=prior?prior.row.revision:0;
  if(input.expectedRevision!==revision)throw Error('CONFLICT:角色設定已更新');
  var row={company:cfg.company,personId:input.personId,active:input.active,roles:input.roles.slice(),grants:input.grants.slice(),revision:revision+1,updatedAt:Date.now()};
  cfg.props.setProperty(wpCoreRoleProperty_(cfg,input.personId),JSON.stringify(row));
  return {personId:row.personId,revision:row.revision,active:row.active,roles:row.roles,grants:row.grants};
 }finally{lock.releaseLock();}
}
/** 僅供正式 RPC 內部呼叫：操作能力由伺服器固定，不取自客戶端。 */
function wpCoreRoleContext_(token,control,activePeople){
 var cfg=wpCodeConfig_();
 if(cfg.roleMode!=='core-v1')return null;
 var session=wpCodeSessionVerify_(token);
 if(!session.personId||!(activePeople||wsPeople_(control,false)).some(function(p){return p.id===session.personId;}))throw Error('固定操作人員已停用，請聯絡管理員');
 var membership=wpCoreRoleRead_(cfg,session.personId);
 if(!membership||!membership.row.active)throw Error('尚未取得有效角色授權，請聯絡管理員');
 return {company:cfg.company,personId:session.personId,keys:membership.keys};
}
/** 已持有 ScriptLock 的員工停用流程呼叫：先取消全部配對及登入，才停用名冊。
 * 任一儲存失敗即中斷名冊異動，已撤銷的授權不恢復，避免重新啟用時復活舊憑證。
 */
function wpRevokePersonDevicesLocked_(id){
 var cfg=wpCodeConfig_(),now=Date.now();if(!cfg.personal)return;
 var records=wpPersonalDevices_(cfg,now),state=wpPersonalPairingState_(cfg,now),changed=false,pairChanged=false,clearDisplay=false;
 Object.keys(records).forEach(function(k){if(records[k].personId===id&&!records[k].revokedAt){records[k].revokedAt=now;changed=true;}});
 if(changed)wpPersonalDevicesSave_(cfg,records);
 if(state.pending&&state.pending.personId===id){state.pending=null;pairChanged=true;clearDisplay=true;}
 Object.keys(state.grants).forEach(function(k){if(state.grants[k].personId===id){delete state.grants[k];pairChanged=true;}});
 if(pairChanged)cfg.props.setProperty('WORKPULSE_PERSONAL_PAIRING_STATE',JSON.stringify(state));
 if(clearDisplay)cfg.props.deleteProperty('WORKPULSE_PAIRING_DISPLAY_CODE');
}
function wpPersonalPairingDigest_(value,cfg){return wpCodeHmac_('workpulse:personal-pairing:'+cfg.scope+':'+value,cfg.key);}
function wpPreparePersonalPairing_(personId){
 wpPrimaryOwnerAssert_();
 var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{
  wpPrimaryOwnerAssert_();
  var cfg=wpCodeConfig_(),now=Date.now();
  if(!cfg.personal)throw Error('尚未啟用逐人配對模式');
  var id=String(personId===undefined?cfg.props.getProperty('WORKPULSE_PAIRING_TARGET')||'':personId);
  if(!id||id.length>120||!wsPeople_(wsBook_(),false).some(function(p){return p.id===id;}))throw Error('請指定有效且啟用的員工 ID');
  var state=wpPersonalPairingState_(cfg,now);
  // 管理員明確重發時舊未使用配對碼立即失效；已登入的裝置不受影響。
  var code=wpCodeHmac_('workpulse:pairing-issue:'+Utilities.getUuid()+':'+Utilities.getUuid()+':'+now,cfg.key);
  if(!/^[A-Za-z0-9_-]{43}$/.test(code))throw Error('無法產生配對碼');
  state.pending={personId:id,until:now+10*60*1000,digest:wpPersonalPairingDigest_(code,cfg)};
  cfg.props.setProperty('WORKPULSE_PERSONAL_PAIRING_STATE',JSON.stringify(state));
  // 只供持有者私下查看；不回傳明碼、不記錄 Logger，使用後移除。
  if(personId===undefined){cfg.props.setProperty('WORKPULSE_PAIRING_DISPLAY_CODE',code);return {prepared:true,expiresAt:state.pending.until};}
  cfg.props.deleteProperty('WORKPULSE_PAIRING_DISPLAY_CODE');
  return {prepared:true,personId:id,code:code,expiresAt:state.pending.until};
 }finally{lock.releaseLock();}
}
function wpCodeSessionIssue_(candidate){
 var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{
  var cfg=wpCodeConfig_(),now=Date.now(),windowMs=5*60*1000,limit=10;
  var raw=cfg.props.getProperty('WORKPULSE_CODE_FAILURE_WINDOW'),record;
  try{record=raw?JSON.parse(raw):{start:now,count:0};}
  catch(e){throw Error('存取碼安全設定異常，請聯絡管理員');}
  if(!record||!Number.isSafeInteger(record.start)||record.start<0||record.start>now||
     !Number.isSafeInteger(record.count)||record.count<0||record.count>limit)
   throw Error('存取碼安全設定異常，請聯絡管理員');
  if(now-record.start>=windowMs)record={start:now,count:0};
  if(record.count>=limit)throw Error('存取碼嘗試次數過多，請稍後再試');
  var value=typeof candidate==='string'&&candidate.length<=128?candidate:'';
  var pairing=cfg.personal?wpPersonalPairingState_(cfg,now):null;
  var valid=pairing?!!pairing.pending&&wpCodeEqual_(wpPersonalPairingDigest_(value,cfg),pairing.pending.digest):wpCodeEqual_(wpCodeHmac_('candidate:'+value,cfg.key),wpCodeHmac_('candidate:'+cfg.code,cfg.key));
  if(!valid){
   record.count++;
   cfg.props.setProperty('WORKPULSE_CODE_FAILURE_WINDOW',JSON.stringify(record));
   throw Error('公司存取碼不正確');
  }
  var exp=now+5*60*1000,nonce=Utilities.getUuid().replace(/-/g,'').toLowerCase();
  if(!/^[a-f0-9]{32}$/.test(nonce))throw Error('無法建立安全工作階段');
  var personId='';
  if(pairing){
   personId=pairing.pending.personId;
   if(!wsPeople_(wsBook_(),false).some(function(p){return p.id===personId;}))throw Error('指定員工已停用，請聯絡管理員');
   if(Object.keys(pairing.grants).length>=25||pairing.grants[nonce])throw Error('目前配對人數較多，請稍後再試');
   pairing.grants[nonce]={personId:personId,until:exp};
   pairing.pending=null;
   // 一次寫入同時消耗配對碼並記錄指定員工；先提交才發憑證。
   cfg.props.setProperty('WORKPULSE_PERSONAL_PAIRING_STATE',JSON.stringify(pairing));
   cfg.props.deleteProperty('WORKPULSE_PAIRING_DISPLAY_CODE');
  }
  var body='v1.'+exp+'.'+nonce;
  return {token:body+'.'+wpCodeSignature_(body,cfg),expiresAt:exp,personId:personId};
 }finally{lock.releaseLock();}
}
function wpCodeSessionVerify_(token){
 var cfg=wpCodeConfig_(),parts=typeof token==='string'&&token.length<=512?token.split('.'):[];
 var bound=parts[0]==='v2',now=Date.now(),exp=Number(parts[1]),signature=parts[parts.length-1],id='';
 if((bound?parts.length!==5:parts[0]!=='v1'||parts.length!==4)||!/^\d{13}$/.test(parts[1]||'')||
    !/^[a-f0-9]{32}$/.test(parts[2]||'')||!/^[A-Za-z0-9_-]{43}$/.test(signature||'')||
    exp<=now||exp>now+(bound?30*24*60*60*1000:5*60*1000)||
    !wpCodeEqual_(signature,wpCodeSignature_(parts.slice(0,-1).join('.'),cfg)))
  throw Error('公司存取工作階段無效或已到期，請重新輸入存取碼');
 if(bound){
  try{id=decodeURIComponent(parts[3]);}catch(e){throw Error('公司存取工作階段無效或已到期，請重新輸入存取碼');}
  if(!id||id.length>120)throw Error('公司存取工作階段無效或已到期，請重新輸入存取碼');
  if(cfg.personal){var device=wpPersonalDevices_(cfg,now)[parts[2]];if(!device||device.revokedAt||device.personId!==id||(device.expiresAt!==exp&&device.previousExpiresAt!==exp))throw Error('裝置工作階段已撤銷或無效，請聯絡管理員重新配對');}
 }
 return {actor:'shared:'+parts[2],expiresAt:exp,personId:id,nonce:parts[2]};
}
/** DR：有效個人配對憑證可在到期前7天續期，每次最多30天，自首次配對最多365天。
 * 舊 token 僅在其原期限內仍有效，容許多分頁與回應遺失重送，不延長舊 token 本身。
 * 必須同裝置、同員工、同公司範圍；撤權、停用、角色停用均拒絕續期。
 */
function wpAccessRenew(input,token){
 var initial=wpCodeSessionVerify_(token);
 if(!initial.personId||!input||Object.keys(input).sort().join(',')!=='action'||input.action!=='renew')throw Error('續期請求無效');
 var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{
  var session=wpCodeSessionVerify_(token),cfg=wpCodeConfig_(),now=Date.now();
  if(!cfg.personal)throw Error('此登入模式不支援續期');
  var control=wsBook_();
  if(!wsPeople_(control,false).some(function(p){return p.id===session.personId;}))throw Error('固定操作人員已停用，請聯絡管理員');
  if(cfg.roleMode==='core-v1')wpCoreRoleContext_(token,control);
  var records=wpPersonalDevices_(cfg,now),d=records[session.nonce];
  if(!d||d.revokedAt)throw Error('裝置工作階段已撤銷或無效，請聯絡管理員重新配對');
  var limit=d.createdAt+365*86400000;
  // Retrying the previous valid token returns the already-issued current expiry, not another extension.
  if(session.expiresAt===d.expiresAt&&d.expiresAt-now<=7*86400000){
   var next=Math.min(now+30*86400000,limit);
   if(next>d.expiresAt){d.previousExpiresAt=d.expiresAt;d.expiresAt=next;wpPersonalDevicesSave_(cfg,records);}
  }
  var body='v2.'+d.expiresAt+'.'+session.nonce+'.'+encodeURIComponent(session.personId).replace(/\./g,'%2E');
  return {token:body+'.'+wpCodeSignature_(body,cfg),expiresAt:d.expiresAt};
 }finally{lock.releaseLock();}
}
/** Returns no company data, secrets, token or email. */
function wpAccessStatus(){
 if(!wpUnified_())throw Error('僅支援單一入口');
 var mode=wpFieldMode_(),cfg=wpSharedExecution_();
 var owner=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase()===cfg.adminEmail;
 if(mode==='domain')wpFieldAccess_();
 if(mode==='shared-code'){
  var access=wpCodeConfig_();
  // Opaque database namespace, not an authorization credential or raw Drive ID.
  var scope=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,'workpulse:browser:'+cfg.sheetId,Utilities.Charset.UTF_8)).replace(/=+$/,'');
  return {mode:mode,owner:owner,scope:scope,renewable:access.personal};
 }
 return {mode:mode,owner:owner};
}
/** 單一入口：未驗證者只取原存取狀態；資料持有者須通過雙重驗證後才讀當月資料。 */
function wpPortalStartup(month){
 var started=Date.now(),access=wpAccessStatus();
 if(!access.owner)return {access:access};
 wpPrimaryOwnerAssert_();
 var accessMs=Date.now()-started;
 var bootstrap=wsSharedBootstrap_(month,undefined,wpFieldAccess_(),true);
 if(bootstrap.user.role!=='admin')throw Error('管理員身分未通過驗證');
 return {access:access,bootstrap:bootstrap,timingMs:{access:accessMs,total:Date.now()-started}};
}
function wpAccessUnlock(code){
 var grant=wpCodeSessionIssue_(code);
 // Only active employee names/IDs are returned before selection; never journals or attendance.
 return {token:grant.token,expiresAt:grant.expiresAt,people:wsPeople_(wsBook_(),false).filter(function(p){return !grant.personId||p.id===grant.personId;}).map(function(p){return {id:p.id,name:p.name};})};
}
function wpAccessBind(id,token){
 var grant=wpCodeSessionVerify_(token);
 if(grant.personId)throw Error('固定操作人員不能切換');
 if(typeof id!=='string'||!id||id.length>120)throw Error('請選擇有效的人員');
 var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{
  grant=wpCodeSessionVerify_(token);
  var cfg=wpCodeConfig_(),control=wsBook_(),person=wsPeople_(control,false).find(function(p){return p.id===id;});
  if(cfg.personal){var pairing=wpPersonalPairingState_(cfg,Date.now()),assigned=pairing.grants[grant.nonce];if(!assigned||assigned.personId!==id||assigned.until!==grant.expiresAt)throw Error('配對碼僅限指定員工');}
  if(!person)throw Error('固定操作人員不存在或已停用，請聯絡管理員');
  if(cfg.personal){
   var deviceNow=Date.now(),devices=wpPersonalDevices_(cfg,deviceNow),device=devices[grant.nonce];
   if(device&&(device.revokedAt||device.personId!==id||device.grantUntil!==grant.expiresAt))throw Error('裝置已撤銷或配對無效，請聯絡管理員');
   if(!device){
    device={personId:id,createdAt:deviceNow,grantUntil:grant.expiresAt,expiresAt:deviceNow+30*24*60*60*1000,revokedAt:0};
    devices[grant.nonce]=device;wpPersonalDevicesSave_(cfg,devices);
   }
   var personalBody='v2.'+device.expiresAt+'.'+grant.nonce+'.'+encodeURIComponent(id).replace(/\./g,'%2E');
   return {token:personalBody+'.'+wpCodeSignature_(personalBody,cfg),expiresAt:device.expiresAt};
  }
  // A short-lived grant can only be bound once. Expired entries are pruned under the same lock.
  var key='WORKPULSE_FIXED_GRANTS',raw=cfg.props.getProperty(key),records=raw?JSON.parse(raw):{},now=Date.now();
  if(!records||typeof records!=='object'||Array.isArray(records))throw Error('固定人員驗證設定異常');
  Object.keys(records).forEach(function(k){if(!records[k]||records[k].until<=now)delete records[k];});
  var previous=records[grant.nonce];
  if(previous&&previous.personId!==id)throw Error('固定操作人員不能切換');
  if(!previous){
   if(Object.keys(records).length>=25)throw Error('目前登入人數較多，請稍後再試');
   previous={personId:id,until:grant.expiresAt,expiresAt:now+30*24*60*60*1000};records[grant.nonce]=previous;
   cfg.props.setProperty(key,JSON.stringify(records));
  }
  var body='v2.'+previous.expiresAt+'.'+grant.nonce+'.'+encodeURIComponent(id).replace(/\./g,'%2E');
  return {token:body+'.'+wpCodeSignature_(body,cfg),expiresAt:previous.expiresAt};
 }finally{lock.releaseLock();}
}

/** DQ：統一入口持有者專用控制台。每一分支固定操作，不允許傳入函式名稱或執行身分。
 * 配對明碼只在明確產生時回傳給通過 Google 雙驗證的持有者，不列入清冊。
 */
function wpOwnerAccessAdmin(input){
 wpPrimaryOwnerAssert_();
 if(!wpUnified_())throw Error('僅支援單一入口');
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('控制台請求無效');
 var action=input.action,keys=Object.keys(input).sort().join(',');
 if(action==='status'&&keys==='action,format'&&input.format==='json-v1'){
  return JSON.stringify(wpOwnerAccessAdmin({action:'status'}));
 }
 if(action==='status'&&keys==='action'){
  var people=wsPeople_(wsBook_(),false);
  // 持有者可先看名冊；不因未配對裝置或尚未啟用配對而隱藏人員。
  var disabled={enabled:false,rolesEnabled:false,setupState:'domain-only',people:people.map(function(p){return {id:p.id,name:p.name,role:null};}),devices:[]};
  if(wpFieldMode_()!=='shared-code')return disabled;
  // 即使公司存取設定不完整，已雙重驗證的持有者仍可查閱名冊；不回傳密鑰或放寬任何登入守衛。
  var cfg;
  try{cfg=wpCodeConfig_();}catch(e){disabled.setupState='shared-config-invalid';return disabled;}
  if(!cfg.personal){disabled.setupState='personal-required';return disabled;}
  var rolesEnabled=cfg.roleMode==='core-v1';
  return {enabled:true,rolesEnabled:rolesEnabled,setupState:rolesEnabled?'ready':'roles-required',company:cfg.company,people:people.map(function(p){
   var m=rolesEnabled?wpCoreRoleRead_(cfg,p.id):null;
   return {id:p.id,name:p.name,role:m?{active:m.row.active,roles:m.row.roles,grants:m.row.grants,revision:m.row.revision}:null};
  }),devices:wpListPersonalDevices_()};
 }
 if(action==='pair'&&keys==='action,personId'&&typeof input.personId==='string')return wpPreparePersonalPairing_(input.personId);
 if(action==='revoke'&&keys==='action,deviceId'&&typeof input.deviceId==='string')return wpRevokePersonalDevice_(input.deviceId);
 if(action==='role'&&keys==='action,role'&&input.role&&typeof input.role==='object'&&!Array.isArray(input.role))return wpSaveCoreRole_(input.role);
 throw Error('控制台請求無效');
}
