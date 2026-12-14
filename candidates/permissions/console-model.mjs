// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 純展示資料與記憶體模擬，不能用作真實登入或授權。
import {roleCatalog,permissionCatalog,validatePermissionMemberships} from './policy.mjs';
import {createInitialPermissionState,encodePermissionState,decodePermissionState,createPermissionStore} from './store.mjs';
export const companyNames=Object.freeze({jie:'潔而樂',dian:'點石成金'});
export const roleNames=Object.freeze({staff:'一般員工',accountant:'會計','artwork-viewer':'美工瀏覽者','artwork-editor':'美工編輯者','operations-manager':'營運主管','dispatch-viewer':'工作交代瀏覽者','dispatch-editor':'工作交代編輯者'});
export const capabilityNames=Object.freeze({'journal.read.self':'本人日誌瀏覽','journal.write.self':'本人日誌編輯','journal.read.all':'全公司日誌瀏覽','journal.write.all':'全公司日誌編輯','attendance.read.self':'本人出勤瀏覽','attendance.write.self':'本人出勤編輯','attendance.read.all':'全公司出勤瀏覽','attendance.write.all':'全公司出勤編輯','report.read':'統計分析','accounting.calculate':'會計本機試算','attendance.export.self':'本人 Excel 匯出','attendance.export.all':'全公司 Excel 匯出','artwork.read':'美工瀏覽','artwork.write':'美工編輯','dispatch.read':'工作交代瀏覽','dispatch.write':'工作交代編輯'});
export const employeeNames=Object.freeze({j1:'範例員工 A',j2:'範例員工 B',j3:'範例主管',d1:'範例員工 A',d2:'範例員工 C'});
const copy=x=>structuredClone(x);
export function demoDirectory(){
 const companies=['jie','dian'].map(companyId=>({companyId,ownerEmail:'owner@example.test',allowedDomain:'example.test'}));
 const accounts=['a','b','c','d'].map(principalId=>({principalId,email:principalId+'@example.test',active:true}));
 const memberships=[['jie','a','j1',['staff','artwork-editor']],['jie','b','j2',['staff','accountant']],['jie','c','j3',['operations-manager','accountant']],['dian','a','d1',['dispatch-editor']],['dian','d','d2',['dispatch-viewer']]].map(([companyId,principalId,employeeId,roles])=>({companyId,principalId,employeeId,active:true,roles,grants:[]}));
 return {companies,accounts,memberships,roster:memberships.map(({companyId,employeeId})=>({companyId,employeeId,active:true}))};
}
export function previewSelection(member){
 const selected=new Set(member.grants),sources=new Map();
 for(const k of member.grants)sources.set(k,['個別授權']);
 for(const role of roleCatalog.filter(r=>r.companyId===member.companyId&&member.roles.includes(r.id)))for(const k of role.keys){selected.add(k);sources.set(k,[...(sources.get(k)||[]),roleNames[role.id]]);}
 let valid=true;try{validatePermissionMemberships([member]);}catch{valid=false;}
 return {valid,rows:permissionCatalog.filter(p=>p.companyId===member.companyId).map(p=>({...p,configured:selected.has(p.key),effective:valid&&member.active&&selected.has(p.key),sources:sources.get(p.key)||[],missingDependency:selected.has(p.key)&&p.requires&&!selected.has(p.requires)}))};
}
export function createDemoConsole(){
 let text=encodePermissionState(createInitialPermissionState(demoDirectory())),sequence=0;
 const read=()=>decodePermissionState(text);
 const store=createPermissionStore({readSession:()=>({activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'}),readState:read,compareAndSwap:(revision,next)=>{if(read().revision!==revision)return false;text=encodePermissionState(next);return true;}});
 function prepare(draft,expectedRevision){return {companyId:draft.companyId,employeeId:draft.employeeId,expectedRevision,requestId:'demo-request-'+String(++sequence).padStart(8,'0'),active:draft.active,roles:copy(draft.roles),grants:copy(draft.grants)};}
 function submit(request,fault='none'){
  // 僅在虛構記憶體工作區重現三種儲存情境，不使用網路。
  if(fault==='before')return {ok:false,reason:'commit-unknown'};
  if(fault==='conflict'){
   const current=store.readCompany(request.companyId),member=current.memberships?.find(m=>m.employeeId===request.employeeId);
   if(!member)return {ok:false,reason:'membership-missing'};
   const external=store.saveMembership(prepare({...member,active:!member.active},current.revision));
   if(!external.ok)return external;
  }
  const result=store.saveMembership(copy(request));
  if(fault==='lost'&&result.ok)return {ok:false,reason:'commit-unknown'};
  return result;
 }
 return Object.freeze({readCompany:store.readCompany,prepare,submit,save(draft,expectedRevision){return submit(prepare(draft,expectedRevision));}});
}
