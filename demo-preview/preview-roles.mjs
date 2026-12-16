// Preview only: fictional identities, reuse the candidate policy, never authenticate real users.
import {roleCatalog,permissionCatalog,validatePermissionMemberships,evaluatePermission} from '../candidates/permissions/policy.mjs';
export const people=Object.freeze([
 {companyId:'jie',employeeId:'sim-design',name:'模擬設計 A',roles:['staff','artwork-editor']},
 {companyId:'jie',employeeId:'sim-dev',name:'模擬開發 B',roles:['staff','accountant']},
 {companyId:'jie',employeeId:'sim-field',name:'模擬工程 C',roles:['operations-manager']},
 {companyId:'dian',employeeId:'sim-dian-a',name:'模擬工作交代 A',roles:['dispatch-editor']},
 {companyId:'dian',employeeId:'sim-dian-b',name:'模擬工作交代 B',roles:['dispatch-viewer']}
].map(p=>Object.freeze({...p,roles:Object.freeze(p.roles)})));
const clone=v=>JSON.parse(JSON.stringify(v));
const seed=()=>({schema:1,memberships:people.map(p=>({companyId:p.companyId,principalId:p.employeeId,employeeId:p.employeeId,active:true,roles:[...p.roles],grants:[]})),audit:[]});
export const rolesFor=c=>roleCatalog.filter(r=>r.companyId===c);
export const grantsFor=c=>permissionCatalog.filter(p=>p.companyId===c);
function validate(s){
 if(s?.schema!==1||!Array.isArray(s.memberships)||s.memberships.length!==people.length||!Array.isArray(s.audit)||s.audit.length>100)throw Error('模擬資料格式錯誤');
 validatePermissionMemberships(s.memberships);
 if(!people.every(p=>s.memberships.some(m=>m.companyId===p.companyId&&m.employeeId===p.employeeId&&m.principalId===p.employeeId)))throw Error('非測試名冊');
 for(const a of s.audit)if(!a||typeof a.at!=='string'||!['role-save','allowed','denied'].includes(a.action)||typeof a.subject!=='string'||typeof a.detail!=='string'||a.subject.length>120||a.detail.length>240)throw Error('稽核格式');
 return s;
}
export const ROLE_STORAGE_KEY='workpulse-preview-roles:v1';
export function createPreviewRoles(storage){
 let state=seed();
 try{const raw=storage?.getItem(ROLE_STORAGE_KEY);if(raw)state=validate(JSON.parse(raw));}catch{}
 const save=next=>{validate(next);storage?.setItem(ROLE_STORAGE_KEY,JSON.stringify(next));state=next;};
 const log=(next,action,subject,detail)=>{next.audit=[...next.audit,{at:new Date().toISOString(),action,subject,detail}].slice(-100);};
 function membership(companyId,employeeId){return state.memberships.find(m=>m.companyId===companyId&&m.employeeId===employeeId);}
 function change(actor,companyId,id,patch){
  if(actor!=='owner')throw Error('只有模擬最高管理員可指派角色');
  const old=membership(companyId,id);if(!old)throw Error('非測試成員');
  const next=clone(state),m=next.memberships.find(x=>x.companyId===companyId&&x.employeeId===id);
  if(typeof patch.active!=='boolean'||!Array.isArray(patch.roles)||!Array.isArray(patch.grants))throw Error('格式錯誤');
  Object.assign(m,{active:patch.active,roles:[...patch.roles],grants:[...patch.grants]});
  log(next,'role-save',id,m.roles.join(',')+' / '+m.grants.join(',').slice(0,100));save(next);return clone(m);
 }
 function check(actor,companyId,capability,targetEmployeeId){
  const p=grantsFor(companyId).find(x=>x.key===capability);
  const m=membership(companyId,actor);
  let result={allowed:false,reason:'capability-unknown'};
  if(p&&actor==='owner'){
   const target=targetEmployeeId===null?null:membership(companyId,targetEmployeeId);
   const valid=p.scope==='company'?targetEmployeeId===null:p.scope==='all'?targetEmployeeId===null||!!target:!!target&&target.active;
   result={allowed:valid,reason:valid?'simulated-owner':'scope-invalid'};
  }else if(p&&m)result=evaluatePermission({identity:{kind:'google-account',verified:true,principalId:m.principalId},memberships:state.memberships,request:{companyId,capability,targetEmployeeId}});
  else if(p)result={allowed:false,reason:'membership-inactive-or-missing'};
  const next=clone(state);log(next,result.allowed?'allowed':'denied',actor,companyId+':'+capability+' / '+result.reason);save(next);return result;
 }
 return Object.freeze({snapshot:()=>clone(state),membership:(c,id)=>clone(membership(c,id)||null),change,check});
}
