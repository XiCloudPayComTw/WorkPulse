// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Private server-only bridge; neither browser claims nor a shared code grant is an identity.
// First integration is jie only: current shared-code roster belongs to that company.
import {evaluatePermission,validatePermissionMemberships} from './policy.mjs';
const denied=reason=>({allowed:false,reason});
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const shape=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
// readIdentity(token) MUST invoke the real server verifier and read the current authoritative roster.
// readMemberships() MUST read an owner-controlled server-side snapshot, never RPC input.
export function createFixedPersonAuthorizer({readIdentity,readMemberships}={}){
 if(typeof readIdentity!=='function'||typeof readMemberships!=='function')throw Error('server-adapter-required');
 return function authorize(token,request){
  if(!shape(request,['companyId','capability','targetEmployeeId'])||request.companyId!=='jie')return denied('request-invalid');
  try{
   const identity=readIdentity(token);
   if(!shape(identity,['companyId','employeeId','activeEmployeeIds'])||identity.companyId!=='jie'||!validId(identity.employeeId)||!Array.isArray(identity.activeEmployeeIds)||identity.activeEmployeeIds.length>500||!identity.activeEmployeeIds.every(validId))return denied('identity-unverified');
   const active=new Set(identity.activeEmployeeIds);
   if(active.size!==identity.activeEmployeeIds.length||!active.has(identity.employeeId))return denied('identity-unverified');
   const rows=readMemberships();
   validatePermissionMemberships(rows);
   // In the fixed-person directory, principalId is the stable employeeId within the company.
   // No fake email or Google account is needed. Other company's rows are not accepted here.
   if(rows.some(m=>m.companyId!=='jie'||m.principalId!==m.employeeId))return denied('directory-invalid');
   const memberships=rows.map(m=>({...m,active:m.active&&active.has(m.employeeId)}));
   // A non-null target must be present in the current active roster; do not expand to other data.
   if(request.targetEmployeeId!==null&&!active.has(request.targetEmployeeId))return denied('scope-target-inactive-or-missing');
   return evaluatePermission({identity:{kind:'fixed-person',verified:true,principalId:identity.employeeId},memberships,request});
  }catch{return denied('server-identity-or-directory-unavailable');}
 };
}
