// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離持有者頁面；RPC 以 GAS 身分與範圍重驗，前端不是授權依據。
export function gasPermissionTransport(runner){
 const call=(name,...args)=>new Promise((resolve,reject)=>{
  try{runner.withSuccessHandler(resolve).withFailureHandler(()=>reject(Error('rpc-unavailable')))[name](...args);}catch{reject(Error('rpc-unavailable'));}
 });
 return {read:()=>call('wpArtworkLabPermissionRead'),save:(input,scope)=>call('wpArtworkLabPermissionSave',input,scope)};
}
export function createLivePermissionConsole({transport,requestId}){
 let snapshot=null,pending=null,phase='empty',draft=null;
 const copy=v=>JSON.parse(JSON.stringify(v));
 const valid=r=>r?.ok===true&&typeof r.scope==='string'&&/^[a-f0-9]{64}$/.test(r.scope)&&Number.isSafeInteger(r.revision)&&r.revision>=0&&Array.isArray(r.memberships)&&Array.isArray(r.audit)&&r.memberships.every(m=>m.companyId==='jie'&&typeof m.employeeId==='string'&&Array.isArray(m.roles)&&Array.isArray(m.grants)&&typeof m.active==='boolean');
 const status=()=>({phase,snapshot:snapshot&&copy(snapshot),pending:pending&&copy(pending),draft:draft&&copy(draft)});
 async function read(){
  if(['loading','saving','uncertain','scope-changed'].includes(phase))return status();
  const previous=phase;phase='loading';
  try{const r=await transport.read();if(!valid(r))throw Error('read-failed');
   if(snapshot&&snapshot.scope!==r.scope){phase='scope-changed';return status();}
   snapshot=copy(r);phase='idle';draft=null;
  }catch{phase=previous==='conflict'?'conflict':'read-failed';}
  return status();
 }
 async function submit(){
  phase='saving';
  try{
   const r=await transport.save(copy(pending.input),pending.scope);
   if(r?.ok===true&&r.revision===pending.input.expectedRevision+1){pending=null;phase='committed';return status();}
   if(r?.ok===false&&r.reason==='revision-conflict'){pending=null;phase='conflict';return status();}
   // 只有明確未寫入的結果可解除原請求；未知、環境變更及 RPC 拒絕保留。
   if(r?.ok===false&&['request-invalid','policy-invalid','no-change','membership-missing','audit-capacity','snapshot-capacity','lock-busy'].includes(r.reason)){
    pending=null;phase='rejected';return status();
   }
  }catch{}
  phase='uncertain';return status();
 }
 return {status,read,async save(member){
  if(phase!=='idle'||!snapshot||!snapshot.memberships.some(m=>m.employeeId===member.employeeId))return status();
  draft=copy(member);pending={scope:snapshot.scope,input:{companyId:'jie',employeeId:member.employeeId,expectedRevision:snapshot.revision,requestId:requestId(),active:member.active,roles:copy(member.roles),grants:copy(member.grants)}};
  return submit();
 },retry:()=>phase==='uncertain'&&pending?submit():Promise.resolve(status())};
}
