/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Isolated owner audit view. Business audit + exact request index must agree.
 * Refuse ambiguous records; no payload, token, notes, payroll or raw cell data.
 */
function wpFixedAuditRows_(audit,index,module){
 if(['journal','attendance'].indexOf(module)<0||audit.length>10000||index.length>10000)throw Error('稽核範圍不符');
 var seen=new Set(),byRequest=new Map();
 index.forEach(function(r){if(!r||seen.has(r.requestId))throw Error('稽核索引重複');seen.add(r.requestId);byRequest.set(r.requestId,r);});
 var matched=new Set(),ids=new Set();
 var rows=audit.map(function(a){
  var r=byRequest.get(String(a.requestId)),recordId=r&&String(module==='journal'?r.journalId:r.attendanceId);
  if(!r||matched.has(r.requestId)||ids.has(String(a.auditId))||!String(a.auditId)||! /^(employee:[A-Za-z0-9_-]{1,120}|owner:[^@\s]+@[^@\s]+)$/.test(String(a.actorEmail))||String(a.actorEmail)!==r.actor||String(a.journalId)!==recordId||Number(a.revision)!==r.revision||!Number.isSafeInteger(r.revision)||r.revision<1||[module+'.created',module+'.updated'].indexOf(String(a.action))<0||!wpFixedDevicePerson_(r.employeeId)||wpDate_(r.date)!==r.date||!Number.isFinite(Date.parse(String(a.occurredAt))))throw Error('稽核與請求索引不一致');
  matched.add(r.requestId);ids.add(String(a.auditId));
  return {companyId:'jie',module:module,actor:r.actor,targetEmployeeId:r.employeeId,date:r.date,occurredAt:String(a.occurredAt),action:String(a.action),revision:r.revision,requestId:r.requestId,outcome:'committed'};
 });
 if(matched.size!==byRequest.size)throw Error('稽核缺少請求紀錄');
 return rows;
}
// Isolated bounded signal for *confirmed* policy denial only. No identity or payload
// received from client; unknown verification is explicitly distinguished from denial.
// Caller is a trusted server adapter and already holds the same script lock.
function wpFixedAuditDenied_(module,scope,actor,operation){
 if(['journal','attendance','report'].indexOf(module)<0||typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||typeof actor!=='string'||! /^(employee:[A-Za-z0-9_-]{1,120}|owner:[^@\s]+@[^@\s]+)$/.test(actor)||['read','write','export','status'].indexOf(operation)<0)throw Error('稽核事件不符');
 var p=PropertiesService.getScriptProperties(),key='WP_FIXED_LAB_DENIALS_V1_'+module,raw=p.getProperty(key),state=raw===null?{version:1,scope:scope,events:[]}:JSON.parse(raw);
 if(!state||state.version!==1||state.scope!==scope||!Array.isArray(state.events)||state.events.length>=64)throw Error('拒絕稽核容量或範圍不符');
 state.events.push({companyId:'jie',module:module,actor:actor,operation:operation,occurredAt:new Date().toISOString(),outcome:'denied'});
 var text=JSON.stringify(state);if(text.length>8000||p.getProperty(key)!==raw)throw Error('拒絕稽核未確認');
 p.setProperty(key,text);if(p.getProperty(key)!==text)throw Error('拒絕稽核未確認');return true;
}

// Only classify an explicit, authenticated policy decision. Other failures stay unknown.
function wpFixedAuditDecision_(module,token,scope,target,operation){
 if(token===null||!wpFixedDevicePerson_(target))return;
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var identity=wpFixedDeviceIdentity_(token),c=module==='journal'?wpFixedJournalContext_('jie',token):wpFixedAttendanceContext_('jie',token);
  if(c.scope!==scope||c.employeeId!==identity.employeeId)return;
  var caps=operation==='export'?['attendance.export.all','attendance.export.self']:[module+'.'+operation+'.all',module+'.'+operation+'.self'];
  var decisions=caps.map(function(cap){return wpFixedRoleAuthorize_(token,{companyId:'jie',capability:cap,targetEmployeeId:target});});
  if(decisions.some(function(v){return v.allowed===true;}))return;
  var explicit=['grant-missing','scope-self-only','scope-target-inactive-or-missing','membership-inactive-or-missing','target-inactive','scope-company-mismatch'];
  if(!decisions.every(function(v){return v.allowed===false&&explicit.indexOf(v.reason)>=0;}))return;
  var d=wpFixedDeviceContext_(),sharedScope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(['workpulse:jie:denial:v1',d.scope,module]),Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
  wpFixedAuditDenied_(module,sharedScope,c.actor,operation);
  throw Error('已確認權限拒絕');
 }finally{lock.releaseLock();}
}
function wpFixedAuditDenials_(module){
 var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);
 var scope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(['workpulse:jie:denial:v1',d.scope,module]),Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
 var raw=d.cfg.props.getProperty('WP_FIXED_LAB_DENIALS_V1_'+module);if(raw===null)return [];
 var s=JSON.parse(raw);if(s?.version!==1||s.scope!==scope||!Array.isArray(s.events)||s.events.length>64||raw.length>8000)throw Error('拒絕稽核無法確認');
 if(s.events.some(function(e){return e.companyId!=='jie'||e.module!==module||e.outcome!=='denied'||! /^(employee:[A-Za-z0-9_-]{1,120}|owner:[^@\s]+@[^@\s]+)$/.test(e.actor)||['read','write','export','status'].indexOf(e.operation)<0||!Number.isFinite(Date.parse(e.occurredAt));}))throw Error('拒絕稽核資料異常');
 return s.events.map(function(e){return {companyId:e.companyId,module:e.module,actor:e.actor,operation:e.operation,occurredAt:e.occurredAt,outcome:'denied'};});
}
