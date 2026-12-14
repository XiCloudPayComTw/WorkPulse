// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 美工第一個功能接線：僅隔離 GAS 讀取可信目錄，保留既有身分與名冊守衛。
// 不將客戶端提供的角色、帳號或員工 ID 當成可信資料。
import {createPermissionAuthorizer,validatePermissionDirectory} from './binding.mjs';
import {decodePermissionState} from './store.mjs';
import {createLockedPermissionStore} from './storage-adapter.mjs';
export function checkArtworkPermissionState(text,owner,domain){
 if(typeof text!=='string'||text.length>40000)throw Error('state-invalid');
 const state=decodePermissionState(text),companies=state.directory.companies;
 if(companies.length!==1||companies[0].companyId!=='jie'||companies[0].ownerEmail!==owner||companies[0].allowedDomain!==domain)throw Error('company-invalid');
 return state;
}
export function createArtworkRoleStore(adapters){
 return createLockedPermissionStore({...adapters,readSession:()=>{
  const session=adapters.readSession();return {activeEmail:session.activeEmail,effectiveEmail:session.effectiveEmail};
 }});
}
const denied=()=>({allowed:false,writesEnabled:false});
export function resolveArtworkRoleAccess({directoryText,actor,owner,domain,employeeId,writeEnabled,versioned=false}={}){
 try{
  if(typeof directoryText!=='string'||directoryText.length>40000||typeof actor!=='string'||actor===owner||typeof employeeId!=='string')return denied();
  const directory=versioned===true?checkArtworkPermissionState(directoryText,owner,domain).directory:JSON.parse(directoryText);
  validatePermissionDirectory(directory);
  const config=directory.companies.find(c=>c.companyId==='jie');
  if(!config||config.ownerEmail!==owner||config.allowedDomain!==domain)return denied();
  const account=directory.accounts.find(a=>a.email.trim().toLowerCase()===actor);
  const member=account&&directory.memberships.find(m=>m.companyId==='jie'&&m.principalId===account.principalId);
  if(!member||member.employeeId!==employeeId)return denied();
  // 同一次判斷使用同一可信快照；每次閘道重新讀取，沒有跨請求快取。
  const authorize=createPermissionAuthorizer({readSession:()=>({activeEmail:actor,effectiveEmail:owner}),readDirectory:()=>directory});
  const allowed=authorize({companyId:'jie',capability:'artwork.read',targetEmployeeId:null}).allowed;
  if(!allowed)return denied();
  return {allowed:true,writesEnabled:writeEnabled===true&&authorize({companyId:'jie',capability:'artwork.write',targetEmployeeId:null}).allowed};
 }catch{return denied();}
}
