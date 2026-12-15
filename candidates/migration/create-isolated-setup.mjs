// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Local-only fresh isolated setup; secrets are generated locally, never logged.
import {randomBytes} from 'node:crypto';
const hex=()=>randomBytes(16).toString('hex');
const secret=()=>randomBytes(32).toString('base64url');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{8,200}$/.test(v);
export function createIsolatedSetup({templates,books,owner,bookIds,month}){
 if(typeof owner!=='string'||!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(owner)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!bookIds||Object.keys(bookIds).sort().join(',')!=='artwork,attendance,dispatch,journal'||!Object.values(bookIds).every(id)||new Set(Object.values(bookIds)).size!==4)throw Error('setup-input');
 const namespace={journal:hex(),attendance:hex(),artwork:hex(),dispatch:hex()},out={properties:{},workbooks:{}};
 const flags={jie:['WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES','WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES','WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES','WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED'],dian:['WP_FIXED_DIAN_LAB_DISPATCH_WRITES']};
 const replacements={'<OWNER_GOOGLE_EMAIL>':owner.toLowerCase(),'<JOURNAL_NAMESPACE_32_HEX>':namespace.journal,'<ATTENDANCE_NAMESPACE_32_HEX>':namespace.attendance,'<ARTWORK_NAMESPACE_32_HEX>':namespace.artwork,'<DISPATCH_NAMESPACE_32_HEX>':namespace.dispatch,'<NEW_JOURNAL_BOOK_ID>':bookIds.journal,'<NEW_ATTENDANCE_BOOK_ID>':bookIds.attendance,'<NEW_ARTWORK_BOOK_ID>':bookIds.artwork,'<NEW_DISPATCH_BOOK_ID>':bookIds.dispatch};
 for(const company of ['jie','dian']){
  const p=templates[company],prefix=company==='jie'?'WP_FIXED_LAB_':'WP_FIXED_DIAN_LAB_';
  if(!p||!flags[company].every(k=>p[k]==='false')||p[prefix+'ACCESS_CODE']!=='<NEW_ISOLATED_ACCESS_CODE>'||p[prefix+'SIGNING_KEY']!=='<NEW_ISOLATED_SIGNING_KEY>'||Object.hasOwn(p,'WORKPULSE_SHEET_ID'))throw Error('unsafe-template');
  const map={...replacements,'<UNIQUE_COMPANY_NAMESPACE_32_HEX>':hex(),'<NEW_ISOLATED_ACCESS_CODE>':secret(),'<NEW_ISOLATED_SIGNING_KEY>':secret()};
  out.properties[company]=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,map[v]??v]));
  if(Object.values(out.properties[company]).some(v=>typeof v!=='string'||/<[^>]+>/.test(v)))throw Error('unresolved-template');
 }
 for(const [name,tabs] of Object.entries(books)){
  const copy=structuredClone(tabs);
  if(!Array.isArray(copy.LabGuard)||copy.LabGuard.length!==1||copy.LabGuard[0].length!==1)throw Error('guard-template');
  let marker=copy.LabGuard[0][0];for(const [a,b] of Object.entries(replacements))marker=marker.replaceAll(a,b);
  if(/<[^>]+>/.test(marker))throw Error('guard-template');
  copy.LabGuard[0][0]=marker;out.workbooks[name]=copy;
 }
 return out;
}
