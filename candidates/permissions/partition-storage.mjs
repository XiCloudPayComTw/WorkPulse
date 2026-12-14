// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 只在可信隔離後端使用。replaceBundle 必須原子替換整組分區及索引，不是逐格寫入。
import {createPermissionStore,encodePermissionState,SNAPSHOT_CAPACITY,DEFAULT_AUDIT_LIMIT,validAuditLimit} from './store.mjs';
import {encodePartitions,decodePartitions} from './partition-codec.mjs';
const fail=reason=>({ok:false,reason});
export function createPartitionedPermissionStore({tryLock,releaseLock,readBundle,replaceBundle,readSession,now,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT}={}){
 if(!validAuditLimit(auditLimit))throw Error('audit-limit-invalid');
 if([tryLock,releaseLock,readBundle,replaceBundle,readSession].some(fn=>typeof fn!=='function')||!Number.isSafeInteger(maxChars)||maxChars<256||maxChars>40000)throw Error('adapter-invalid');
 const readState=()=>decodePartitions(readBundle(),maxChars,auditLimit);
 const store=createPermissionStore({readSession,readState,now,auditLimit,compareAndSwap(expected,next){
  if(readState().revision!==expected)return false;
  encodePermissionState(next,auditLimit); // 先執行既有完整權限及稽核驗證。
  let bundle;
  try{bundle=encodePartitions(next,maxChars,auditLimit);}catch(e){if(e.message==='partition-capacity')return SNAPSHOT_CAPACITY;throw e;}
  if(replaceBundle(bundle)!==true)return undefined;
  const actual=readBundle();decodePartitions(actual,maxChars,auditLimit);
  if(actual.manifest!==bundle.manifest||actual.parts.some((text,i)=>text!==bundle.parts[i]))return undefined;
  return true;
 }});
 function locked(operation,write){
  let acquired=false,result;
  try{acquired=tryLock()===true;if(!acquired)return fail('lock-busy');result=operation();}
  catch{result=fail(write?'commit-unknown':'store-unavailable-or-invalid');}
  finally{if(acquired)try{releaseLock();}catch{result=fail(write?'commit-unknown':'store-unavailable-or-invalid');}}
  return result;
 }
 return Object.freeze({readCompany:company=>locked(()=>store.readCompany(company),false),saveMembership:input=>locked(()=>store.saveMembership(input),true)});
}
