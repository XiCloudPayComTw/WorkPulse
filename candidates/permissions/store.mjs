// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離權限儲存契約；不接 GAS、Sheets 或正式 RPC。CAS 必須由可信儲存器原子實作。
import {validatePermissionDirectory} from './binding.mjs';
const companies=['jie','dian'];
// 只由可信後端設定；預設不放寬，擴充仍受分區容量限制。
export const DEFAULT_AUDIT_LIMIT=1000;
export const MAX_AUDIT_LIMIT=5000;
export const validAuditLimit=n=>Number.isSafeInteger(n)&&n>=1&&n<=MAX_AUDIT_LIMIT;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const requestId=v=>id(v)&&v.length>=12;
const revision=(v,limit)=>Number.isSafeInteger(v)&&v>=0&&v<=limit;
const keys=(v,max)=>Array.isArray(v)&&v.length<=max&&Array.from(v).every(k=>typeof k==='string'&&/^[a-z][a-z0-9.-]{0,79}$/.test(k))&&new Set(v).size===v.length;
const permissions=o=>shape(o,['active','roles','grants'])&&typeof o.active==='boolean'&&keys(o.roles,32)&&keys(o.grants,64);
const selection=o=>({active:o.active,roles:o.roles.slice().sort(),grants:o.grants.slice().sort()});
const addr=v=>typeof v==='string'?v.trim().toLowerCase():'';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const fail=reason=>({ok:false,reason});
function validateState(state,limit=DEFAULT_AUDIT_LIMIT){
 if(!validAuditLimit(limit))throw Error('audit-limit-invalid');
 if(!shape(state,['schema','revision','directory','audit'])||state.schema!==1||!revision(state.revision,limit)||!Array.isArray(state.audit)||state.audit.length!==state.revision)throw Error('state-invalid');
 validatePermissionDirectory(state.directory);
 const seen=new Set();
 for(let i=0;i<state.audit.length;i++){
  const row=state.audit[i];
  if(!shape(row,['revision','companyId','employeeId','requestId','actor','at','before','after'])||row.revision!==i+1||!companies.includes(row.companyId)||!id(row.employeeId)||!requestId(row.requestId)||typeof row.actor!=='string'||!row.actor||addr(row.actor)!==row.actor||!iso(row.at)||!permissions(row.before)||!permissions(row.after)||equal(selection(row.before),selection(row.after)))throw Error('audit-invalid');
  const key=row.companyId+':'+row.requestId;if(seen.has(key))throw Error('audit-duplicate');seen.add(key);
 }
 return state;
}
export function createInitialPermissionState(directory){return validateState({schema:1,revision:0,directory:structuredClone(directory),audit:[]});}
export function encodePermissionState(state,auditLimit=DEFAULT_AUDIT_LIMIT){return JSON.stringify(validateState(state,auditLimit));}
export function decodePermissionState(text,auditLimit=DEFAULT_AUDIT_LIMIT){if(typeof text!=='string')throw Error('state-invalid');return validateState(JSON.parse(text),auditLimit);}
// 公司持有者須同時符合 active/effective 身分；角色授權不能替代此條件。
function ownerFor(state,companyId,session){
 if(!shape(session,['activeEmail','effectiveEmail']))return null;
 const company=state.directory.companies.find(c=>c.companyId===companyId),owner=addr(company?.ownerEmail);
 return owner&&addr(session.activeEmail)===owner&&addr(session.effectiveEmail)===owner?owner:null;
}
// 僅限可信適配器在尚未呼叫寫入介面時回傳此內部訊號。
export const SNAPSHOT_CAPACITY=Symbol('snapshot-capacity');
// compareAndSwap(expectedRevision,nextState)：true=成功、false=衝突、SNAPSHOT_CAPACITY=預檢超限未寫入。
// 呼叫者只能是可信後端；真實 Sheets 鎖、持久化及未知提交結果核對仍待實作。
export function createPermissionStore({readSession,readState,compareAndSwap,now=()=>new Date().toISOString(),auditLimit=DEFAULT_AUDIT_LIMIT}={}){
 if(!validAuditLimit(auditLimit))throw Error('audit-limit-invalid');
 if([readSession,readState,compareAndSwap,now].some(fn=>typeof fn!=='function'))throw Error('server-store-required');
 function current(companyId){
  const state=decodePermissionState(encodePermissionState(readState(),auditLimit),auditLimit),actor=ownerFor(state,companyId,readSession());
  return {state,actor};
 }
 return Object.freeze({
  readCompany(companyId){
   if(!companies.includes(companyId))return fail('request-invalid');
   try{
    const {state,actor}=current(companyId);if(!actor)return fail('owner-required');
    return {ok:true,revision:state.revision,memberships:state.directory.memberships.filter(m=>m.companyId===companyId),audit:state.audit.filter(a=>a.companyId===companyId)};
   }catch{return fail('store-unavailable-or-invalid');}
  },
  saveMembership(input){
   if(!shape(input,['companyId','employeeId','expectedRevision','requestId','active','roles','grants'])||!companies.includes(input.companyId)||!id(input.employeeId)||!revision(input.expectedRevision,auditLimit)||!requestId(input.requestId)||typeof input.active!=='boolean'||!keys(input.roles,32)||!keys(input.grants,64))return fail('request-invalid');
   const after=selection(input);
   let state,actor;try{({state,actor}=current(input.companyId));}catch{return fail('store-unavailable-or-invalid');}
   if(!actor)return fail('owner-required');
   const previous=state.audit.find(a=>a.companyId===input.companyId&&a.requestId===input.requestId);
   if(previous){
    if(previous.actor!==actor||previous.employeeId!==input.employeeId||previous.revision!==input.expectedRevision+1||!equal(selection(previous.after),after))return fail('request-reused');
    return {ok:true,replayed:true,revision:previous.revision};
   }
   if(state.revision!==input.expectedRevision)return fail('revision-conflict');
   if(state.revision===auditLimit)return fail('audit-capacity');
   const member=state.directory.memberships.find(m=>m.companyId===input.companyId&&m.employeeId===input.employeeId);
   if(!member)return fail('membership-missing');
   const before=selection(member);if(equal(before,after))return fail('no-change');
   Object.assign(member,after);
   try{validatePermissionDirectory(state.directory);}catch{return fail('policy-invalid');}
   try{
    const at=now();if(!iso(at))return fail('clock-invalid');
    state.revision++;
    state.audit.push({revision:state.revision,companyId:input.companyId,employeeId:input.employeeId,requestId:input.requestId,actor,at,before,after});
    validateState(state,auditLimit);
    // 不在衝突時自動覆寫，也不在回應未知時自動重送。
    const committed=compareAndSwap(input.expectedRevision,state);
    if(committed===false)return fail('revision-conflict');
    if(committed===SNAPSHOT_CAPACITY)return fail('snapshot-capacity');
    if(committed!==true)return fail('commit-unknown');
    return {ok:true,replayed:false,revision:state.revision};
   }catch{return fail('commit-unknown');}
  }
 });
}
