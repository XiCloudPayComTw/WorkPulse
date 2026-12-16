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
 for(const a of s.audit){if(a.companyId!==undefined&&(!['jie','dian'].includes(a.companyId)||typeof a.actor!=='string'||a.actor.length>120))throw Error('稽核範圍');}
 return s;
}
export const ROLE_STORAGE_KEY='workpulse-preview-roles:v1';
export function createPreviewRoles(storage){
 let state=seed();
 try{const raw=storage?.getItem(ROLE_STORAGE_KEY);if(raw)state=validate(JSON.parse(raw));}catch{}
 const save=next=>{validate(next);storage?.setItem(ROLE_STORAGE_KEY,JSON.stringify(next));state=next;};
 const log=(next,action,subject,detail,companyId,actor)=>{next.audit=[...next.audit,{at:new Date().toISOString(),action,subject:String(subject).slice(0,120),detail:String(detail).slice(0,240),companyId,actor}].slice(-100);};
 function membership(companyId,employeeId){return state.memberships.find(m=>m.companyId===companyId&&m.employeeId===employeeId);}
 function change(actor,companyId,id,patch){
  if(actor!=='owner'){if(['jie','dian'].includes(companyId)&&membership(companyId,actor)){const next=clone(state);log(next,'denied',membership(companyId,id)?id:actor,'role-save / owner-required',companyId,actor);save(next);}throw Error('只有模擬最高管理員可指派角色');}
  const old=membership(companyId,id);if(!old)throw Error('非測試成員');
  const next=clone(state),m=next.memberships.find(x=>x.companyId===companyId&&x.employeeId===id);
  if(typeof patch.active!=='boolean'||!Array.isArray(patch.roles)||!Array.isArray(patch.grants))throw Error('格式錯誤');
  Object.assign(m,{active:patch.active,roles:[...patch.roles],grants:[...patch.grants]});
  const summarize=x=>(x.active?'啟用':'停用')+'｜'+(x.roles.join(',')||'無角色')+'｜'+(x.grants.join(',')||'無個別授權');
  log(next,'role-save',id,summarize(old)+' → '+summarize(m),companyId,actor);save(next);return clone(m);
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
  const next=clone(state);if(!['jie','dian'].includes(companyId))return result;
  log(next,result.allowed?'allowed':'denied',p&&targetEmployeeId&&membership(companyId,targetEmployeeId)?targetEmployeeId:(m?actor:actor==='owner'?'owner':'unknown'),(p?capability:'unknown')+' / '+result.reason,companyId,m||actor==='owner'?actor:'unknown');save(next);return result;
 }
 return Object.freeze({snapshot:()=>clone(state),membership:(c,id)=>clone(membership(c,id)||null),change,check});
}
