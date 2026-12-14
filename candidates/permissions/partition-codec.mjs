// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Node 隔離分區編碼；尚未接入 Sheets。雜湊只用於一致性檢查，不是授權或簽章。
import {createHash} from 'node:crypto';
import {DEFAULT_AUDIT_LIMIT,validAuditLimit} from './store.mjs';
const sections=['companies','accounts','roster','memberships','audit'];
const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
const fail=()=>{throw Error('partition-invalid');};
const capacity=()=>{throw Error('partition-capacity');};
const validLimit=n=>Number.isSafeInteger(n)&&n>=256&&n<=40000;
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function encodePartitions(state,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT){
 if(!validAuditLimit(auditLimit)||!validLimit(maxChars)||!shape(state,['schema','revision','directory','audit'])||state.schema!==1||!Number.isSafeInteger(state.revision)||state.revision<0||state.revision>auditLimit||!shape(state.directory,sections.slice(0,4))||!Array.isArray(state.audit)||state.audit.length!==state.revision)fail();
 const parts=[],entries=[];
 for(const section of sections){
  const rows=section==='audit'?state.audit:state.directory[section];
  if(!Array.isArray(rows)||rows.length>(section==='audit'?auditLimit:section==='companies'?2:500))fail();
  let chunk=[],start=parts.length;
  const flush=()=>{if(!chunk.length)return;const text=JSON.stringify(chunk);if(text.length>maxChars||parts.length>=128)capacity();parts.push(text);chunk=[];};
  for(const row of rows){
   if(row===null||typeof row!=='object'||Array.isArray(row))fail();
   if(JSON.stringify([...chunk,row]).length>maxChars){flush();if(JSON.stringify([row]).length>maxChars)capacity();}
   chunk.push(row);
  }
  flush();entries.push({section,count:rows.length,start,parts:parts.length-start});
 }
 const manifest=JSON.stringify({format:1,revision:state.revision,entries,checks:parts.map(text=>({chars:text.length,sha256:digest(text)}))});
 if(manifest.length>maxChars)capacity();
 return {manifest,parts};
}
export function decodePartitions(bundle,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT){
 if(!validAuditLimit(auditLimit)||!validLimit(maxChars)||!shape(bundle,['manifest','parts'])||typeof bundle.manifest!=='string'||bundle.manifest.length>maxChars||!Array.isArray(bundle.parts)||bundle.parts.length>128)fail();
 const m=JSON.parse(bundle.manifest);
 if(!shape(m,['format','revision','entries','checks'])||m.format!==1||!Array.isArray(m.entries)||m.entries.length!==sections.length||!Array.isArray(m.checks)||m.checks.length!==bundle.parts.length)fail();
 const chunks=Array.from(bundle.parts,(text,i)=>{const check=m.checks[i];if(typeof text!=='string'||text.length>maxChars||!shape(check,['chars','sha256'])||check.chars!==text.length||check.sha256!==digest(text))fail();const rows=JSON.parse(text);if(!Array.isArray(rows)||!rows.length)fail();return rows;});
 const data={};let cursor=0;
 for(let i=0;i<sections.length;i++){
  const e=m.entries[i];if(!shape(e,['section','count','start','parts'])||e.section!==sections[i]||e.start!==cursor||!Number.isSafeInteger(e.parts)||e.parts<0||cursor+e.parts>chunks.length)fail();
  const rows=chunks.slice(cursor,cursor+e.parts).flat();if(rows.length!==e.count)fail();data[e.section]=rows;cursor+=e.parts;
 }
 if(cursor!==chunks.length)fail();
 const {audit,...directory}=data,state={schema:1,revision:m.revision,directory,audit};
 // 要求唯一的標準分區格式，拒絕多餘、重排或不一致的索引。
 const canonical=encodePartitions(state,maxChars,auditLimit);
 if(canonical.manifest!==bundle.manifest||canonical.parts.some((text,i)=>text!==bundle.parts[i]))fail();
 return state;
}
