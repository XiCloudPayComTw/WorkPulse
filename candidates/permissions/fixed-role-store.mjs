// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Fixed-person role log. Private trusted server adapter only; never load a browser-supplied directory.
import {validatePermissionMemberships} from './policy.mjs';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const requestId=v=>id(v)&&v.length>=12;
const scopeId=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const email=v=>typeof v==='string'&&v.length<=254&&/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(v);
const shape=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(v,k));
const list=(v,max)=>Array.isArray(v)&&v.length<=max&&Array.from(v).every(k=>typeof k==='string'&&/^[a-z][a-z0-9.-]{0,79}$/.test(k))&&new Set(v).size===v.length;
const selection=v=>({active:v.active,roles:v.roles.slice().sort(),grants:v.grants.slice().sort()});
const empty=()=>({active:false,roles:[],grants:[]});
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validSelection=v=>shape(v,['active','roles','grants'])&&typeof v.active==='boolean'&&list(v.roles,32)&&list(v.grants,64);
const member=(employeeId,s)=>({companyId:'jie',principalId:employeeId,employeeId,...selection(s)});
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const fail=reason=>({ok:false,reason});
export const FIXED_ROLE_MAX_CHARS=8000;
export const FIXED_ROLE_MAX_EVENTS=64;
function checkContext({scope,owner,people}={}){
 if(!scopeId(scope)||!email(owner)||!Array.isArray(people)||people.length>500)throw Error('context-invalid');
 const ids=new Set();
 for(const p of people){
  if(!shape(p,['id','name','active'])||!id(p.id)||ids.has(p.id)||typeof p.name!=='string'||p.name.length>200||typeof p.active!=='boolean')throw Error('roster-invalid');
  ids.add(p.id);
 }
}
function decode(text,c){
 checkContext(c);
 const state=text==null?{schema:1,scope:c.scope,revision:0,audit:[]}:JSON.parse(text);
 if(text!=null&&(typeof text!=='string'||text.length>FIXED_ROLE_MAX_CHARS))throw Error('state-invalid');
 if(!shape(state,['schema','scope','revision','audit'])||state.schema!==1||state.scope!==c.scope||!Array.isArray(state.audit)||state.audit.length>FIXED_ROLE_MAX_EVENTS||state.revision!==state.audit.length)throw Error('state-invalid');
 const selections=new Map(),seen=new Set();
 for(let i=0;i<state.audit.length;i++){
  const e=state.audit[i];
  if(!shape(e,['revision','companyId','employeeId','requestId','actor','at','before','after'])||e.revision!==i+1||e.companyId!=='jie'||!id(e.employeeId)||!requestId(e.requestId)||seen.has(e.requestId)||e.actor!==c.owner||!iso(e.at)||!validSelection(e.before)||!validSelection(e.after)||!equal(e.before,selection(e.before))||!equal(e.after,selection(e.after))||!equal(e.before,selections.get(e.employeeId)||empty())||equal(e.before,e.after))throw Error('audit-invalid');
  validatePermissionMemberships([member(e.employeeId,e.after)]);
  seen.add(e.requestId);selections.set(e.employeeId,e.after);
 }
 return {state,selections};
}
function view(c,selections){
 // Missing role record means no access, never infer roles from name or job title.
 return c.people.map(p=>member(p.id,selections.get(p.id)||empty()));
}
// For business authorization. Context and state are supplied solely by server; no owner
// active session required, because the device verifier separately authenticates the employee.
export function readFixedRoleMemberships(text,c){
 const {selections}=decode(text,c);
 return view(c,selections).map(m=>({...m,active:m.active&&c.people.find(p=>p.id===m.employeeId).active}));
}
// Each operation must run under the same ScriptLock as device and future business writes.
export function createFixedRoleStore({readContext,readText,replaceText,now=()=>new Date().toISOString()}={}){
 if([readContext,readText,replaceText,now].some(fn=>typeof fn!=='function'))throw Error('server-store-required');
 function current(){
  const c=readContext();
  if(c.activeEmail!==c.owner||c.effectiveEmail!==c.owner)throw Error('owner-required');
  const raw=readText(),data=decode(raw,c);
  return {c,raw,...data};
 }
 return Object.freeze({
  readCompany(){
   try{
    const {c,state,selections}=current();
    return {ok:true,scope:c.scope,revision:state.revision,memberships:view(c,selections).filter(m=>c.people.find(p=>p.id===m.employeeId).active),people:c.people.map(p=>({...p})),audit:state.audit};
   }catch{return fail('owner-or-store-required');}
  },
  saveMembership(input,scope){
   if(!shape(input,['companyId','employeeId','expectedRevision','requestId','active','roles','grants'])||input.companyId!=='jie'||!id(input.employeeId)||!requestId(input.requestId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||input.expectedRevision>FIXED_ROLE_MAX_EVENTS||!scopeId(scope)||!validSelection({active:input.active,roles:input.roles,grants:input.grants}))return fail('request-invalid');
   let c,raw,state,selections;
   try{({c,raw,state,selections}=current());}catch{return fail('owner-or-store-required');}
   if(c.scope!==scope)return fail('scope-changed');
   const after=selection(input),previous=state.audit.find(a=>a.requestId===input.requestId);
   if(previous){
    if(previous.employeeId!==input.employeeId||previous.revision!==input.expectedRevision+1||!equal(previous.after,after))return fail('request-reused');
    return {ok:true,replayed:true,revision:previous.revision};
   }
   if(state.revision!==input.expectedRevision)return fail('revision-conflict');
   if(!c.people.some(p=>p.id===input.employeeId&&p.active))return fail('membership-missing');
   if(state.revision>=FIXED_ROLE_MAX_EVENTS)return fail('audit-capacity');
   const before=selections.get(input.employeeId)||empty();
   if(equal(before,after))return fail('no-change');
   try{validatePermissionMemberships([member(input.employeeId,after)]);}catch{return fail('policy-invalid');}
   const at=now();if(!iso(at))return fail('clock-invalid');
   state.revision++;
   state.audit.push({revision:state.revision,companyId:'jie',employeeId:input.employeeId,requestId:input.requestId,actor:c.owner,at,before,after});
   const next=JSON.stringify(state);
   if(next.length>FIXED_ROLE_MAX_CHARS)return fail('snapshot-capacity');
   try{
    const latest=current();
    if(latest.c.scope!==scope)return fail('scope-changed');
    if(latest.raw!==raw)return fail('revision-conflict');
    if(!latest.c.people.some(p=>p.id===input.employeeId&&p.active))return fail('membership-missing');
    if(replaceText(next)!==true||readText()!==next)return fail('commit-unknown');
    return {ok:true,replayed:false,revision:state.revision};
   }catch{return fail('commit-unknown');}
  }
 });
}
