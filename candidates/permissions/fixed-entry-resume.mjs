// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Entry resume uses the already-issued bearer token; never unlocks, pairs,
// deletes a token, or silently switches identity after an outage.
export async function resumeFixedEntry({token,scope,readCredential,resume}){
 if(typeof token!=='string'||!/^v3\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(token)||!/^[A-Za-z0-9_-]{43}$/.test(scope)||typeof readCredential!=='function'||typeof resume!=='function'||readCredential()!==token)throw Error('裝置未確認');
 const r=await resume(token,scope);
 if(readCredential()!==token)throw Error('裝置已變更');
 if(r?.status!=='active')throw Error(r?.status==='pending'?'等待管理員核定':r?.status==='invalid'?'裝置已失效，請聯絡管理員':'暫時無法核對裝置，已保留原憑證');
 if(r.deviceId!==token.split('.')[1]||typeof r.employeeId!=='string'||!r.employeeId||!Number.isFinite(r.expiresAt)||!Number.isFinite(r.hardExpiresAt)||r.expiresAt>r.hardExpiresAt)throw Error('續期回應不符');
 return {employeeId:r.employeeId,expiresAt:r.expiresAt,hardExpiresAt:r.hardExpiresAt};
}
export function callFixedResume(run,token,scope,timeoutMs=30000){
 return new Promise((resolve,reject)=>{let done=false;const finish=(ok,v)=>{if(done)return;done=true;clearTimeout(timer);if(ok)resolve(v);else reject(Error('裝置續期未確認'));};const timer=setTimeout(()=>finish(false),timeoutMs);
 try{run.withSuccessHandler(v=>finish(true,v)).withFailureHandler(()=>finish(false)).wpFixedLabResume(token,scope);}catch{finish(false);}
 });
}
