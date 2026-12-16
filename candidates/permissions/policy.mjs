// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離純政策；不讀寫資料、不驗證登入、不註冊 RPC、不匯入正式網站。
// identity 與 memberships 必須由未來可信伺服器轉接器提供，絕不可採用客戶端聲稱的 verified。
const companyIds=['jie','dian'];
const entries=[
 ['jie','journal.read.self','self'],['jie','journal.write.self','self','journal.read.self'],
 ['jie','journal.read.all','all'],['jie','journal.write.all','target','journal.read.all'],
 ['jie','attendance.read.self','self'],['jie','attendance.write.self','self','attendance.read.self'],
 ['jie','attendance.read.all','all'],['jie','attendance.write.all','target','attendance.read.all'],
 ['jie','report.read','company'],
 ['jie','accounting.calculate','company','attendance.read.all'],
 ['jie','attendance.export.self','self','attendance.read.self',true],
 ['jie','attendance.export.all','all','attendance.read.all',true],
 ['jie','artwork.read','company'],['jie','artwork.write','company','artwork.read'],
 ['dian','dispatch.read','company'],['dian','dispatch.write','company','dispatch.read']
];
const catalog=new Map(entries.map(([companyId,key,scope,requires,explicitOnly])=>[companyId+':'+key,Object.freeze({companyId,key,scope,requires:requires??null,explicitOnly:explicitOnly===true})]));
export const permissionCatalog=Object.freeze([...catalog.values()]);
// 角色是候選權限組合，不是既有職稱，也不是管理員身分。
const templates=[
 ['jie','staff',['journal.read.self','journal.write.self','attendance.read.self','attendance.write.self']],
 ['jie','accountant',['attendance.read.all','report.read','accounting.calculate']],
 ['jie','artwork-viewer',['artwork.read']],
 ['jie','artwork-editor',['artwork.read','artwork.write']],
 ['jie','operations-manager',['journal.read.self','journal.read.all','journal.write.self','journal.write.all','attendance.read.self','attendance.read.all','attendance.write.self','attendance.write.all','report.read']],
 ['dian','dispatch-viewer',['dispatch.read']],
 ['dian','dispatch-editor',['dispatch.read','dispatch.write']]
];
const roles=new Map(templates.map(([companyId,id,keys])=>[companyId+':'+id,Object.freeze({companyId,id,keys:Object.freeze(keys.slice())})]));
export const roleCatalog=Object.freeze([...roles.values()]);
// 高風險操作留在現有資料持有者守衛；本候選引擎即使有角色或直接授權也不開放。
export const reservedCapabilities=Object.freeze(['permission.read','permission.write','personnel.read','personnel.write','journal.delete','backup.read','backup.write','backup.export','restore.execute','system.initialize','system.migrate','system.write','salary.persist','dispatch.members.write','settings.write']);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const validList=(v,max)=>Array.isArray(v)&&v.length<=max&&Array.from(v).every(validKey)&&new Set(v).size===v.length;
const validKey=v=>typeof v==='string'&&/^[a-z][a-z0-9.-]{0,79}$/.test(v);
const denied=reason=>({allowed:false,reason});
const allowed=()=>({allowed:true,reason:'granted'});
function compileMemberships(memberships){
 if(!Array.isArray(memberships)||memberships.length>500)throw Error('membership-invalid');
 const byPrincipal=new Map(),byEmployee=new Map();
 for(const member of memberships){
  if(!shape(member,['companyId','principalId','employeeId','active','roles','grants'])||!companyIds.includes(member.companyId)||!validId(member.principalId)||!validId(member.employeeId)||typeof member.active!=='boolean'||!validList(member.roles,32)||!validList(member.grants,64))throw Error('membership-invalid');
  const pk=member.companyId+':'+member.principalId,ek=member.companyId+':'+member.employeeId;
  if(byPrincipal.has(pk)||byEmployee.has(ek))throw Error('membership-duplicate');
  const keys=new Set();
  for(const id of member.roles){
   const role=roles.get(member.companyId+':'+id);if(!role)throw Error('role-invalid');
   for(const key of role.keys)keys.add(key);
  }
  for(const key of member.grants){
   if(!catalog.has(member.companyId+':'+key))throw Error('grant-invalid');
   keys.add(key);
  }
  // 先合併角色，再檢查依賴；不暗中補足瀏覽權限或跨公司能力。
  for(const key of keys){const p=catalog.get(member.companyId+':'+key);if(p.requires&&!keys.has(p.requires))throw Error('grant-dependency');}
  const row={active:member.active,employeeId:member.employeeId,keys};
  byPrincipal.set(pk,row);byEmployee.set(ek,row);
 }
 return {byPrincipal,byEmployee};
}
// 供隔離儲存層完整驗證，不授予任何操作權限。
export function validatePermissionMemberships(memberships){compileMemberships(memberships);return true;}
// 每次判斷重新使用當次可信成員資料；不保存跨請求快取。
// request 的 targetEmployeeId：本人/指定員工操作必填，整公司查詢可為 null。
// 此結果只代表候選政策，後端仍須驗證實際 RPC、資料列及寫入鎖內權限。
export function evaluatePermission({identity,memberships,request}={}){
 if(!shape(identity,['kind','verified','principalId'])||!['google-account','fixed-person'].includes(identity.kind)||identity.verified!==true||!validId(identity.principalId))return denied('identity-unverified');
 if(!shape(request,['companyId','capability','targetEmployeeId'])||!companyIds.includes(request.companyId)||!validKey(request.capability)||(request.targetEmployeeId!==null&&!validId(request.targetEmployeeId)))return denied('request-invalid');
 const capability=catalog.get(request.companyId+':'+request.capability);
 if(!capability)return denied(reservedCapabilities.includes(request.capability)?'owner-only-reserved':'capability-unknown');
 let index;
 try{index=compileMemberships(memberships);}catch(e){return denied(e.message);}
 const member=index.byPrincipal.get(request.companyId+':'+identity.principalId);
 if(!member||!member.active)return denied('membership-inactive-or-missing');
 if(!member.keys.has(capability.key))return denied('grant-missing');
 const target=request.targetEmployeeId;
 if(capability.scope==='company')return target===null?allowed():denied('scope-invalid');
 if(capability.scope==='self')return target===member.employeeId?allowed():denied('scope-self-only');
 if(capability.scope==='target'&&target===null)return denied('scope-target-required');
 if(target!==null){
  const other=index.byEmployee.get(request.companyId+':'+target);
  if(!other)return denied('scope-company-mismatch');
  if(capability.scope==='target'&&!other.active)return denied('target-inactive');
 }
 return allowed();
}
