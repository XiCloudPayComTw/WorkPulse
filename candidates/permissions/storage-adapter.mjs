// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離後端適配契約：單一共享鎖與完整快照原子替換，尚未接入 GAS。
import {createPermissionStore,decodePermissionState,encodePermissionState,SNAPSHOT_CAPACITY} from './store.mjs';
const fail=reason=>({ok:false,reason});
export function createLockedPermissionStore({tryLock,releaseLock,readText,replaceText,readSession,now,maxChars=40000}={}){
 if([tryLock,releaseLock,readText,replaceText,readSession].some(fn=>typeof fn!=='function')||!Number.isSafeInteger(maxChars)||maxChars<1||maxChars>40000)throw Error('adapter-invalid');
 const checked=text=>{if(typeof text!=='string'||text.length>maxChars)throw Error('snapshot-capacity-or-invalid');return text;};
 const readState=()=>decodePermissionState(checked(readText()));
 const store=createPermissionStore({readSession,readState,now,compareAndSwap(expected,next){
  if(readState().revision!==expected)return false;
  const text=encodePermissionState(next);
  // 先在鎖內完成版本核對及序列化；超限確定未呼叫 replaceText。
  if(text.length>maxChars)return SNAPSHOT_CAPACITY;
  // replaceText 必須原子替換完整快照；不可拆分名冊與稽核寫入。
  if(replaceText(text)!==true)return undefined;
  if(readText()!==text)return undefined;
  return true;
 }});
 function locked(operation,write){
  let acquired=false,result;
  try{
   acquired=tryLock()===true;
   if(!acquired)return fail('lock-busy');
   result=operation();
  }catch{result=fail(write?'commit-unknown':'store-unavailable-or-invalid');}
  finally{
   if(acquired)try{releaseLock();}catch{result=fail(write?'commit-unknown':'store-unavailable-or-invalid');}
  }
  return result;
 }
 return Object.freeze({readCompany:company=>locked(()=>store.readCompany(company),false),saveMembership:input=>locked(()=>store.saveMembership(input),true)});
}
