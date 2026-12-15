/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private v3 browser credential registry; NOT in any deployed GAS bundle.
 * All state changes share ScriptLock. Caller must not already hold the lock.
 */
var WP_FIXED_DEVICE_PROPERTY_='WORKPULSE_FIXED_DEVICE_CANDIDATE_V1';
var WP_FIXED_DEVICE_DAY_=86400000;
function wpFixedDeviceError_(){return Error('裝置憑證無效、未核定或已到期');}
function wpFixedDeviceId_(v){return typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);}
function wpFixedDevicePerson_(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);}
function wpFixedDeviceShape_(v,keys){
 return v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(function(k){return Object.prototype.hasOwnProperty.call(v,k);});
}
function wpFixedDeviceContext_(){
 var cfg=wpCodeConfig_(),site=wpConfig_();
 if(cfg.props.getProperty('WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED')!=='true'||typeof site.sheetId!=='string'||!site.sheetId)throw wpFixedDeviceError_();
 var scope=wpCodeHmac_(JSON.stringify(['workpulse:fixed-device-registry:v1',site.sheetId,cfg.code]),cfg.key);
 return {cfg:cfg,scope:scope,owner:site.adminEmail};
}
function wpFixedDeviceOwner_(c){
 var active=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 var effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 if(!active||active!==c.owner||effective!==c.owner)throw Error('僅最高管理員可核定裝置');
}
function wpFixedDevicePeople_(){
 var ids=wsPeople_(wsBook_(),false).map(function(p){return p.id;});
 if(ids.length>500||!ids.every(wpFixedDevicePerson_)||new Set(ids).size!==ids.length)throw Error('固定人員名冊異常');
 return ids;
}
function wpFixedDeviceState_(c){
 var raw=c.cfg.props.getProperty(WP_FIXED_DEVICE_PROPERTY_);
 if(raw===null||raw===undefined)return {schema:1,scope:c.scope,records:[]};
 if(typeof raw!=='string'||raw.length>8000)throw Error('裝置目錄容量或格式不符');
 var s=JSON.parse(raw);
 if(!wpFixedDeviceShape_(s,['schema','scope','records'])||s.schema!==1||s.scope!==c.scope||!Array.isArray(s.records)||s.records.length>32)throw Error('裝置目錄範圍或格式不符');
 var seen=new Set();
 s.records.forEach(function(r){
  if(!wpFixedDeviceShape_(r,['id','employeeId','status','until','hardUntil'])||!wpFixedDeviceId_(r.id)||!wpFixedDevicePerson_(r.employeeId)||seen.has(r.id)||['pending','active','revoked'].indexOf(r.status)<0||!Number.isSafeInteger(r.until)||!Number.isSafeInteger(r.hardUntil)||r.until<=0||r.hardUntil<r.until)throw Error('裝置目錄紀錄異常');
  seen.add(r.id);
 });
 return s;
}
function wpFixedDeviceWrite_(c,s){
 var raw=JSON.stringify(s);
 if(s.records.length>32||raw.length>8000)throw Error('裝置目錄已達候選容量');
 c.cfg.props.setProperty(WP_FIXED_DEVICE_PROPERTY_,raw);
 if(c.cfg.props.getProperty(WP_FIXED_DEVICE_PROPERTY_)!==raw)throw Error('裝置目錄寫入結果未知');
}
function wpFixedDeviceLock_(fn){
 var lock=LockService.getScriptLock();lock.waitLock(5000);
 try{return fn(wpFixedDeviceContext_());}finally{lock.releaseLock();}
}
function wpFixedDevicePrune_(s,now){
 s.records=s.records.filter(function(r){return r.until>now;});
}
function wpFixedDeviceToken_(c,r){
 var sig=wpCodeHmac_(JSON.stringify(['workpulse:fixed-device-token:v3',c.scope,r.id,r.employeeId]),c.cfg.key);
 return 'v3.'+r.id+'.'+sig;
}
// Fresh five-minute v1 grant only. Old v2 sessions cannot self-upgrade.
// The request returns a private bearer credential; the id alone is only a pairing reference.
function wpFixedDeviceRequest_(employeeId,grantToken){
 return wpFixedDeviceLock_(function(c){
  var grant=wpCodeSessionVerify_(grantToken),now=Date.now();
  if(grant.personId||!wpFixedDevicePerson_(employeeId)||wpFixedDevicePeople_().indexOf(employeeId)<0)throw wpFixedDeviceError_();
  var s=wpFixedDeviceState_(c);wpFixedDevicePrune_(s,now);
  var r=s.records.find(function(x){return x.id===grant.nonce;});
  if(r){
   if(r.status!=='pending'||r.employeeId!==employeeId)throw wpFixedDeviceError_();
  }else{
   r={id:grant.nonce,employeeId:employeeId,status:'pending',until:grant.expiresAt,hardUntil:grant.expiresAt};
   s.records.push(r);wpFixedDeviceWrite_(c,s);
  }
  return {deviceId:r.id,token:wpFixedDeviceToken_(c,r),status:'pending',expiresAt:r.until};
 });
}
// Owner must compare pairing reference and employeeId with the actual device.
function wpFixedDeviceApprove_(id,employeeId){
 return wpFixedDeviceLock_(function(c){
  wpFixedDeviceOwner_(c);var now=Date.now(),s=wpFixedDeviceState_(c);
  if(!wpFixedDeviceId_(id)||!wpFixedDevicePerson_(employeeId)||wpFixedDevicePeople_().indexOf(employeeId)<0)throw wpFixedDeviceError_();
  var r=s.records.find(function(x){return x.id===id;});
  if(!r||r.employeeId!==employeeId||r.until<=now||r.status==='revoked')throw wpFixedDeviceError_();
  if(r.status==='pending'){
   wpFixedDevicePrune_(s,now);r.status='active';r.until=now+30*WP_FIXED_DEVICE_DAY_;r.hardUntil=now+365*WP_FIXED_DEVICE_DAY_;
   wpFixedDeviceWrite_(c,s);
  }
  return {deviceId:r.id,status:r.status,expiresAt:r.until,hardExpiresAt:r.hardUntil};
 });
}
function wpFixedDeviceList_(){
 var c=wpFixedDeviceContext_();wpFixedDeviceOwner_(c);
 var now=Date.now(),s=wpFixedDeviceState_(c);
 return s.records.filter(function(r){return r.until>now;}).map(function(r){
  return {deviceId:r.id,employeeId:r.employeeId,status:r.status,expiresAt:r.until,hardExpiresAt:r.hardUntil};
 });
}
function wpFixedDeviceRevoke_(id,employeeId){
 return wpFixedDeviceLock_(function(c){
  wpFixedDeviceOwner_(c);
  if(!wpFixedDeviceId_(id)||!wpFixedDevicePerson_(employeeId))throw wpFixedDeviceError_();
  var s=wpFixedDeviceState_(c),now=Date.now(),r=s.records.find(function(x){return x.id===id;});
  if(!r||r.employeeId!==employeeId)throw wpFixedDeviceError_();
  if(r.status!=='revoked'){
   // Retain tombstone past the maximum remaining v1 grant lifetime.
   r.status='revoked';r.until=now+5*60000;r.hardUntil=r.until;wpFixedDeviceWrite_(c,s);
  }
  return {deviceId:r.id,status:'revoked'};
 });
}
function wpFixedDeviceVerified_(c,s,token,now){
 var parts=typeof token==='string'&&token.length<=100?token.split('.'):[];
 if(parts.length!==3||parts[0]!=='v3'||!wpFixedDeviceId_(parts[1])||!/^[A-Za-z0-9_-]{43}$/.test(parts[2]))throw wpFixedDeviceError_();
 var r=s.records.find(function(x){return x.id===parts[1];});
 if(!r||r.status!=='active'||r.until<=now||!wpCodeEqual_(token,wpFixedDeviceToken_(c,r)))throw wpFixedDeviceError_();
 var ids=wpFixedDevicePeople_();
 if(ids.indexOf(r.employeeId)<0)throw wpFixedDeviceError_();
 return {record:r,ids:ids};
}
// Read-only verification: no implicit writes or lock acquisition, so future business
// RPCs can verify again within their existing ScriptLock before committing.
function wpFixedDeviceIdentity_(token){
 var c=wpFixedDeviceContext_(),v=wpFixedDeviceVerified_(c,wpFixedDeviceState_(c),token,Date.now());
 return {companyId:'jie',employeeId:v.record.employeeId,activeEmployeeIds:v.ids};
}
// Stable bearer token, server-side sliding expiry; renew at most when <=15 days remain.
// Absolute 365-day limit requires a new owner-approved pairing.
function wpFixedDeviceRenew_(token){
 return wpFixedDeviceLock_(function(c){
  var s=wpFixedDeviceState_(c),now=Date.now(),r=wpFixedDeviceVerified_(c,s,token,now).record;
  var next=Math.min(now+30*WP_FIXED_DEVICE_DAY_,r.hardUntil);
  if(r.until-now<=15*WP_FIXED_DEVICE_DAY_&&next>r.until){
   wpFixedDevicePrune_(s,now);r.until=next;wpFixedDeviceWrite_(c,s);
  }
  return {deviceId:r.id,expiresAt:r.until,hardExpiresAt:r.hardUntil};
 });
}
