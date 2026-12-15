// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Navigation projection only. Does not authorize RPCs or replace production routing.
import {NAV,COMPANY_WORKSPACES,DISPATCH_NAV} from '../../src/app/navigation.js';
const existing=Object.fromEntries(NAV.map(n=>[n.id,n]));
const route=(companyId,item,service,ownerOnly=false)=>Object.freeze({...item,companyId,service,ownerOnly});
export const fixedPortalRoutes=Object.freeze([
 route('jie',existing.attendance,'attendance'),
 route('jie',existing.entry,'journal-write'),
 route('jie',existing.history,'journal-read'),
 route('jie',existing.insights,'report'),
 route('jie',{id:'artwork',label:'美工管理',symbol:'pen'},'artwork'),
 route('jie',existing.settings,'settings',true),
 route('jie',existing.team,'permissions',true),
 route('jie',{id:'audit',label:'操作稽核',symbol:'shield'},'audit',true),
 route('dian',DISPATCH_NAV[0],'dispatch'),
 route('dian',{id:'dian-permissions',label:'管理員控制台',symbol:'users'},'permissions',true)
]);
const validCompany=id=>COMPANY_WORKSPACES.some(c=>c.id===id&&c.entry!==null);
const validGrant=(v,r)=>v&&v.companyId===r.companyId&&v.service===r.service&&v.allowed===true&&typeof v.owner==='boolean'&&(!r.ownerOnly||v.owner===true);
export function projectFixedPortal(companyId,grants){
 if(!validCompany(companyId)||!Array.isArray(grants))return [];
 const routes=fixedPortalRoutes.filter(r=>r.companyId===companyId);
 return routes.filter(r=>{const matches=grants.filter(g=>g?.companyId===r.companyId&&g.service===r.service);return matches.length===1&&validGrant(matches[0],r);}).map(r=>({...r}));
}
// readGrant must invoke the current server-side verified module adapter, normalize
// the response and never derive owner/allowed from a client role string or a hash.
// Every navigation revalidates; business RPCs still enforce their own authorization.
export function createFixedPortalNavigation({readGrant,readGrants,clearView,showView}={}){
 if([readGrant,clearView,showView].some(fn=>typeof fn!=='function'))throw Error('缺少正式入口轉接器');
 let epoch=0,companyId=null,routes=[];
 const snapshot=()=>({companyId,routes:routes.map(x=>({...x}))});
 function invalidate(){epoch++;companyId=null;routes=[];clearView();}
 async function selectCompany(id){
  invalidate();if(!validCompany(id))return snapshot();
  const e=epoch,defs=fixedPortalRoutes.filter(r=>r.companyId===id);let grants=[];
  if(typeof readGrants==='function'){try{grants=await readGrants(id);}catch{return snapshot();}}
  else grants=await Promise.all(defs.map(async r=>{try{return await readGrant({companyId:id,service:r.service});}catch{return null;}}));
  if(e!==epoch)return snapshot();
  companyId=id;routes=projectFixedPortal(id,grants);return snapshot();
 }
 async function open(view){
  const r=routes.find(x=>x.id===view);if(!r||!companyId)return false;
  const e=++epoch;clearView();
  let grant;try{grant=await readGrant({companyId:r.companyId,service:r.service});}catch{}
  if(e!==epoch)return false;
  if(!validGrant(grant,r)){routes=routes.filter(x=>x.id!==view);return false;}
  showView({...r});return true;
 }
 return {snapshot,selectCompany,open,invalidate};
}
