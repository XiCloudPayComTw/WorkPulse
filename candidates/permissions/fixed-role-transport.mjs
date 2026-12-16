// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Only for the isolated fixed-person GAS project.
export function fixedRoleTransport(runner){
 const call=(name,...args)=>new Promise((resolve,reject)=>{
  try{runner.withSuccessHandler(resolve).withFailureHandler(()=>reject(Error('rpc-unavailable')))[name](...args);}catch{reject(Error('rpc-unavailable'));}
 });
 return Object.freeze({
  read:()=>call('wpFixedLabRead'),save:(input,scope)=>call('wpFixedLabSave',input,scope),
  approve:(id,person,scope)=>call('wpFixedLabApprove',id,person,scope),
  revoke:(id,person,scope)=>call('wpFixedLabRevoke',id,person,scope)
 });
}
