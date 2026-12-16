// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Private dependency-injected Dian service. No production RPC and no Jie-token fallback.
import {evaluatePermission,validatePermissionMemberships} from '../permissions/policy.mjs';
import {validStoredDraft,validateBriefRecord} from '../../src/features/dispatch/storage.js';
import {briefWeekday} from '../../src/features/dispatch/daily-brief.js';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const requestId=v=>id(v)&&v.length>=12;
const shape=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys;
const copy=o=>JSON.parse(JSON.stringify(o));
function cleanDraft(d){
 if(!shape(d,'date,duration,location,note,tasks')||!Array.isArray(d.tasks)||d.tasks.some(t=>!shape(t,'people,work'))||!validStoredDraft(d))throw Error('工作單格式不符');
 return {date:d.date,duration:d.duration,location:d.location,tasks:d.tasks.map(t=>({work:t.work,people:t.people})),note:d.note};
}
export function createFixedDispatchService({readIdentity,readMemberships,readScope,assertOwner,withLock,readText,replaceText,now=()=>new Date().toISOString()}){
 if([readIdentity,readMemberships,readScope,assertOwner,withLock,readText,replaceText,now].some(x=>typeof x!=='function'))throw Error('server-adapter-required');
 function authorize(token,capability){
  const scope=readScope();if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope))throw Error('點石成金範圍不符');
  if(token===null){const owner=assertOwner();if(typeof owner!=='string'||!/^[^@\s]+@[^@\s]+$/.test(owner))throw Error('管理員未確認');return {scope,actor:'owner:'+owner};}
  const v=readIdentity(token);
  if(!shape(v,'activeEmployeeIds,companyId,employeeId')||v.companyId!=='dian'||!id(v.employeeId)||!Array.isArray(v.activeEmployeeIds)||v.activeEmployeeIds.length>500||!v.activeEmployeeIds.every(id)||new Set(v.activeEmployeeIds).size!==v.activeEmployeeIds.length||!v.activeEmployeeIds.includes(v.employeeId))throw Error('點石成金身分未確認');
  const members=readMemberships();validatePermissionMemberships(members);
  if(members.some(m=>m.companyId!=='dian'||m.principalId!==m.employeeId))throw Error('點石成金名冊不符');
  const memberships=members.map(m=>({...m,active:m.active&&v.activeEmployeeIds.includes(m.employeeId)}));
  if(!evaluatePermission({identity:{kind:'fixed-person',verified:true,principalId:v.employeeId},memberships,request:{companyId:'dian',capability,targetEmployeeId:null}}).allowed)throw Error('工作交代未授權');
  return {scope,actor:'employee:'+v.employeeId};
 }
 function same(a,b){return a.scope===b.scope&&a.actor===b.actor;}
 function state(date,scope){
  if(!briefWeekday(date))throw Error('日期無效');
  const raw=readText(date);
  if(raw===null)return {raw,events:[]};
  if(typeof raw!=='string'||raw.length>450000)throw Error('工作單容量不符');
  const s=JSON.parse(raw);if(!shape(s,'companyId,date,events,scope,version')||s.companyId!=='dian'||s.scope!==scope||s.date!==date||s.version!==1||!Array.isArray(s.events)||s.events.length>20)throw Error('工作單狀態不符');
  const seen=new Set();
  s.events.forEach((e,i)=>{if(!shape(e,'actor,draft,requestId,revision,updatedAt')||!requestId(e.requestId)||seen.has(e.requestId)||e.revision!==i+1||typeof e.actor!=='string'||! /^(employee:|owner:).+/.test(e.actor)||!Number.isFinite(Date.parse(e.updatedAt))||cleanDraft(e.draft).date!==date)throw Error('工作單索引不符');seen.add(e.requestId);});
  return {raw,events:s.events};
 }
 function result(date,e){return validateBriefRecord({companyId:'dian',version:1,date,revision:e?.revision||0,draft:e?copy(e.draft):null,updatedAt:e?.updatedAt||null},date);}
 return {
  status(token){try{const r=authorize(token,'dispatch.read');let canWrite=false;try{canWrite=same(r,authorize(token,'dispatch.write'));}catch{}return {companyId:'dian',allowed:true,scope:r.scope,canWrite};}catch{return {companyId:'dian',allowed:false};}},
  read(token,scope,date){const a=authorize(token,'dispatch.read');if(a.scope!==scope)throw Error('工作單範圍不符');return withLock(()=>{if(!same(a,authorize(token,'dispatch.read')))throw Error('工作單授權已變更');const s=state(date,scope),r=result(date,s.events.at(-1));if(!same(a,authorize(token,'dispatch.read')))throw Error('工作單授權已變更');return r;});},
  save(token,scope,input){
   const a=authorize(token,'dispatch.write');if(a.scope!==scope||!shape(input,'draft,expectedRevision,requestId')||!requestId(input.requestId)||!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0)throw Error('工作單請求不符');
   const draft=cleanDraft(input.draft);
   return withLock(()=>{
    const check=()=>{if(!same(a,authorize(token,'dispatch.write')))throw Error('工作單授權已變更');};check();
    const s=state(draft.date,scope),old=s.events.at(-1),prior=s.events.find(e=>e.requestId===input.requestId);
    if(prior){if(prior!==old||prior.actor!==a.actor||prior.revision!==input.expectedRevision+1||JSON.stringify(prior.draft)!==JSON.stringify(draft))throw Error('原請求不符');check();return {...result(draft.date,prior),deduplicated:true};}
    if((old?.revision||0)!==input.expectedRevision||s.events.length>=20)throw Error('工作單版本衝突或容量達上限');
    const e={actor:a.actor,draft,requestId:input.requestId,revision:input.expectedRevision+1,updatedAt:now()};
    const r=result(draft.date,e),text=JSON.stringify({companyId:'dian',date:draft.date,scope,version:1,events:[...s.events,e]});
    if(text.length>450000||readText(draft.date)!==s.raw)throw Error('工作單狀態已變更');
    check();if(replaceText(draft.date,s.raw,text)!==true||readText(draft.date)!==text)throw Error('工作單儲存未確認');
    return {...r,deduplicated:false};
   });
  }
 };
}
