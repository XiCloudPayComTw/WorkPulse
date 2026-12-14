// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離持有者頁面；RPC 以 GAS 身分與範圍重驗，前端不是授權依據。
export function gasPermissionTransport(runner){
 const call=(name,...args)=>new Promise((resolve,reject)=>{
  try{runner.withSuccessHandler(resolve).withFailureHandler(()=>reject(Error('rpc-unavailable')))[name](...args);}catch{reject(Error('rpc-unavailable'));}
 });
 return {read:()=>call('wpArtworkLabPermissionRead'),save:(input,scope)=>call('wpArtworkLabPermissionSave',input,scope)};
}
// 生產隔離頁面必須提供持久日誌與同源鎖，不使用記憶體替代。
export function createLivePermissionConsole({transport,requestId,journal}){
 let snapshot=null,pending=null,phase='empty',draft=null;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const valid=r=>r?.ok===true&&typeof r.scope==='string'&&/^[a-f0-9]{64}$/.test(r.scope)&&Number.isSafeInteger(r.revision)&&r.revision>=0&&Array.isArray(r.memberships)&&Array.isArray(r.audit)&&r.memberships.every(m=>m.companyId==='jie'&&typeof m.employeeId==='string'&&Array.isArray(m.roles)&&Array.isArray(m.grants)&&typeof m.active==='boolean');
 const status=()=>({phase,snapshot:snapshot&&copy(snapshot),pending:pending&&copy(pending),draft:draft&&copy(draft)});
 const active=()=>phase==='loading'||phase==='saving';
 const recover=p=>{pending=copy(p);draft=null;phase='uncertain';};
 async function exclusive(fn){try{return await journal.exclusive(fn);}catch{phase=pending?'uncertain':'storage-blocked';return status();}}
 async function read(){
  if(active()||phase==='uncertain'||phase==='scope-changed')return status();
  const previous=phase;phase='loading';
  return exclusive(async()=>{
   const saved=journal.read();if(saved){recover(saved);return status();}
   try{const r=await transport.read();if(!valid(r))throw Error('read-failed');
    if(snapshot&&snapshot.scope!==r.scope){phase='scope-changed';return status();}
    snapshot=copy(r);phase='idle';draft=null;
   }catch{phase=previous==='conflict'?'conflict':'read-failed';}
   return status();
  });
 }
 async function submit(retry){
  let r;
  try{r=await transport.save(copy(pending.input),pending.scope);}catch{phase='uncertain';return status();}
  let next=null;
  if(r?.ok===true&&r.revision===pending.input.expectedRevision+1)next='committed';
  // 後端同一範圍先查原請求稽核才判定版本衝突；其餘重送拒絕不足以證明原請求未提交。
  else if(r?.ok===false&&r.reason==='revision-conflict')next='conflict';
  else if(!retry&&r?.ok===false&&['request-invalid','policy-invalid','no-change','membership-missing','audit-capacity','snapshot-capacity','lock-busy'].includes(r.reason))next='rejected';
  if(!next){phase='uncertain';return status();}
  journal.clear(pending);pending=null;phase=next;return status();
 }
 return {status,read,async save(member){
  if(phase!=='idle'||!snapshot||!snapshot.memberships.some(m=>m.employeeId===member.employeeId))return status();
  phase='saving';
  return exclusive(async()=>{
   const saved=journal.read();if(saved){recover(saved);return status();}
   draft=copy(member);
   const p={scope:snapshot.scope,input:{companyId:'jie',employeeId:member.employeeId,expectedRevision:snapshot.revision,requestId:requestId(),active:member.active,roles:copy(member.roles),grants:copy(member.grants)}};
   // 寫入並讀回成功才允許 RPC；若儲存介面失敗不送出。
   journal.write(p);pending=p;return submit(false);
  });
 },async retry(){
  if(phase!=='uncertain'||!pending)return status();
  phase='saving';
  return exclusive(async()=>{
   const saved=journal.read();
   if(!saved){pending=null;draft=null;phase='read-required';return status();}
   if(JSON.stringify(saved)!==JSON.stringify(pending)){recover(saved);return status();}
   return submit(true);
  });
 }};
}
