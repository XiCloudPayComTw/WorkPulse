// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離伺服器身分轉接契約；不可在客戶端建立，也不註冊任何 GAS RPC。
import {evaluatePermission,validatePermissionMemberships} from './policy.mjs';
const companies=['jie','dian'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const domain=v=>typeof v==='string'&&v.length<=253&&/^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?)+$/.test(v);
function email(v){
 if(typeof v!=='string')return null;
 const s=v.trim().toLowerCase(),parts=s.split('@');
 return s.length<=254&&parts.length===2&&parts[0].length<=64&&/^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?$/.test(parts[0])&&domain(parts[1])?s:null;
}
const deny=reason=>({allowed:false,reason});
const list=(v,max)=>Array.isArray(v)&&v.length<=max;
function put(map,key,value){if(map.has(key))throw Error('duplicate');map.set(key,value);}
function directory(snapshot){
 if(!shape(snapshot,['companies','accounts','roster','memberships'])||!list(snapshot.companies,2)||!list(snapshot.accounts,500)||!list(snapshot.roster,500)||!list(snapshot.memberships,500))throw Error('directory-invalid');
 const configs=new Map(),byEmail=new Map(),byPrincipal=new Map(),roster=new Map(),memberKeys=new Map(),employeeKeys=new Map(),memberships=[];
 for(const c of snapshot.companies){
  if(!shape(c,['companyId','ownerEmail','allowedDomain'])||!companies.includes(c.companyId)||!domain(c.allowedDomain))throw Error('company-invalid');
  const owner=email(c.ownerEmail);if(!owner||owner.split('@')[1]!==c.allowedDomain)throw Error('owner-invalid');
  put(configs,c.companyId,{owner,domain:c.allowedDomain});
 }
 for(const a of snapshot.accounts){
  if(!shape(a,['principalId','email','active'])||!validId(a.principalId)||typeof a.active!=='boolean')throw Error('account-invalid');
  const addr=email(a.email);if(!addr)throw Error('email-invalid');
  const row={principalId:a.principalId,email:addr,active:a.active};put(byEmail,addr,row);put(byPrincipal,a.principalId,row);
 }
 for(const r of snapshot.roster){
  if(!shape(r,['companyId','employeeId','active'])||!configs.has(r.companyId)||!validId(r.employeeId)||typeof r.active!=='boolean')throw Error('roster-invalid');
  put(roster,r.companyId+':'+r.employeeId,r.active);
 }
 for(const m of snapshot.memberships){
  if(!shape(m,['companyId','principalId','employeeId','active','roles','grants'])||!configs.has(m.companyId)||!validId(m.principalId)||!validId(m.employeeId)||typeof m.active!=='boolean'||!list(m.roles,32)||!list(m.grants,64))throw Error('membership-invalid');
  const account=byPrincipal.get(m.principalId),key=m.companyId+':'+m.employeeId;
  if(!account||!roster.has(key)||account.email.split('@')[1]!==configs.get(m.companyId).domain)throw Error('binding-invalid');
  put(memberKeys,m.companyId+':'+m.principalId,true);put(employeeKeys,key,true);
  // 帳號、成員、在職名冊三者都啟用才允許；不以客戶端選取姓名覆寫。
  memberships.push({companyId:m.companyId,principalId:m.principalId,employeeId:m.employeeId,active:account.active&&m.active&&roster.get(key),roles:m.roles.slice(),grants:m.grants.slice()});
 }
 return {configs,byEmail,memberships};
}
// 完整驗證候選目錄（包含角色與直接授權），僅供可信伺服器儲存層。
export function validatePermissionDirectory(snapshot){validatePermissionMemberships(directory(snapshot).memberships);return true;}
// readSession/readDirectory 只能由未來可信後端組裝。每次呼叫重新取得資料，無快取。
// request 僅接受業務操作範圍，不能傳入 email、角色、verified、共用碼或名冊。
export function createPermissionAuthorizer({readSession,readDirectory}){
 if(typeof readSession!=='function'||typeof readDirectory!=='function')throw Error('server-adapter-required');
 return function authorize(request){
  if(!shape(request,['companyId','capability','targetEmployeeId'])||!companies.includes(request.companyId)||typeof request.capability!=='string'||(request.targetEmployeeId!==null&&!validId(request.targetEmployeeId)))return deny('request-invalid');
  try{
   const session=readSession();
   if(!shape(session,['activeEmail','effectiveEmail']))return deny('identity-unverified');
   const active=email(session.activeEmail),effective=email(session.effectiveEmail);
   if(!active||!effective)return deny('identity-unverified');
   const data=directory(readDirectory()),config=data.configs.get(request.companyId);
   if(!config||effective!==config.owner||active.split('@')[1]!==config.domain)return deny('company-execution-unverified');
   const account=data.byEmail.get(active);
   if(!account||!account.active)return deny('account-inactive-or-missing');
   return evaluatePermission({identity:{kind:'google-account',verified:true,principalId:account.principalId},memberships:data.memberships,request});
  }catch{return deny('server-directory-unavailable-or-invalid');}
 };
}
