// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離 Node 稽核保存格式；只從可信現行快照產生副本，不刪除或移動歷史。
import {createHash} from 'node:crypto';
import {encodePermissionState,decodePermissionState,DEFAULT_AUDIT_LIMIT,validAuditLimit} from './store.mjs';
const hash=text=>createHash('sha256').update(text,'utf8').digest('hex');
const validLimit=n=>Number.isSafeInteger(n)&&n>=256&&n<=40000;
const fail=()=>{throw Error('archive-invalid');};
const capacity=()=>{throw Error('archive-capacity');};
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
function split(rows,maxChars){
 const parts=[];let chunk=[],size=2;
 for(const row of rows){
  const text=JSON.stringify(row);
  if(text.length+2>maxChars)capacity();
  if(size+text.length+(chunk.length?1:0)>maxChars){parts.push('['+chunk.join(',')+']');chunk=[];size=2;}
  size+=text.length+(chunk.length?1:0);chunk.push(text);
 }
 if(chunk.length)parts.push('['+chunk.join(',')+']');
 return parts;
}
function build(state,throughRevision,maxChars){
 if(!validLimit(maxChars)||!Number.isSafeInteger(throughRevision)||throughRevision<0||throughRevision>state.revision)fail();
 const rows=state.audit.slice(0,throughRevision);
 const index=rows.map(r=>({companyId:r.companyId,requestId:r.requestId,revision:r.revision}));
 const parts=split(rows,maxChars),indexParts=split(index,maxChars);
 if(parts.length+indexParts.length>128)capacity();
 const checks=list=>list.map(text=>({chars:text.length,sha256:hash(text)}));
 const manifest=JSON.stringify({format:1,throughRevision,count:rows.length,checks:checks(parts),indexChecks:checks(indexParts)});
 if(manifest.length>maxChars)capacity();
 return {manifest,parts,indexParts};
}
export function createAuditArchive(state,throughRevision,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT){
 const validated=decodePermissionState(encodePermissionState(state,auditLimit),auditLimit);
 return build(validated,throughRevision,maxChars);
}
// 只能在可信後端、同一已核對的現行版本下開啟。索引不是授權、提交證明或復原依據。
export function openAuditArchive(archive,currentState,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT){
 if(!validAuditLimit(auditLimit)||!validLimit(maxChars)||!shape(archive,['manifest','parts','indexParts'])||typeof archive.manifest!=='string'||archive.manifest.length>maxChars||!Array.isArray(archive.parts)||!Array.isArray(archive.indexParts)||archive.parts.length+archive.indexParts.length>128)fail();
 for(const list of [archive.parts,archive.indexParts])for(const text of list)if(typeof text!=='string'||text.length>maxChars)fail();
 const m=JSON.parse(archive.manifest),state=decodePermissionState(encodePermissionState(currentState,auditLimit),auditLimit);
 const expected=build(state,m?.throughRevision,maxChars);
 const equal=(a,b)=>a.length===b.length&&a.every((text,i)=>text===b[i]);
 if(archive.manifest!==expected.manifest||!equal(expected.parts,archive.parts)||!equal(expected.indexParts,archive.indexParts))fail();
 const index=new Map(expected.indexParts.flatMap(text=>JSON.parse(text)).map(r=>[r.companyId+':'+r.requestId,r.revision]));
 return Object.freeze({
  throughRevision:m.throughRevision,
  count:m.throughRevision,
  lookup(companyId,requestId){
   if(!['jie','dian'].includes(companyId)||typeof requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(requestId))fail();
   const revision=index.get(companyId+':'+requestId);
   // null 只表示保存範圍內未找到，不能推論此請求從未提交。
   return revision===undefined?null:{revision};
  }
 });
}

// 增量格式與舊版完整前綴格式分離；不裁切現行稽核，也不建立獨立授權來源。
const validRange=(start,end,revision)=>Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&end>start&&end<=revision;
function buildSegment(state,afterRevision,throughRevision,maxChars){
 if(!validLimit(maxChars)||!validRange(afterRevision,throughRevision,state.revision))fail();
 const rows=state.audit.slice(afterRevision,throughRevision);
 const index=rows.map(r=>({companyId:r.companyId,requestId:r.requestId,revision:r.revision}));
 const parts=split(rows,maxChars),indexParts=split(index,maxChars);
 if(parts.length+indexParts.length>128)capacity();
 const checks=list=>list.map(text=>({chars:text.length,sha256:hash(text)}));
 const manifest=JSON.stringify({format:2,afterRevision,throughRevision,count:rows.length,checks:checks(parts),indexChecks:checks(indexParts)});
 if(manifest.length>maxChars)capacity();
 return {manifest,parts,indexParts};
}
export function createAuditSegment(state,afterRevision,throughRevision,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT){
 const validated=decodePermissionState(encodePermissionState(state,auditLimit),auditLimit);
 return buildSegment(validated,afterRevision,throughRevision,maxChars);
}
// 指定完整保存邊界，從0起連續驗證，不自行猜測最後一個區段是否遺失。
// 只供可信後端使用，所有區段必須與同一份已驗證現行歷史一致。
export function openAuditSegments(segments,currentState,throughRevision,maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT){
 if(!validAuditLimit(auditLimit)||!validLimit(maxChars)||!Array.isArray(segments)||segments.length>128)fail();
 const state=decodePermissionState(encodePermissionState(currentState,auditLimit),auditLimit);
 if(!Number.isSafeInteger(throughRevision)||throughRevision<0||throughRevision>state.revision)fail();
 let cursor=0;
 const index=new Map();
 const equal=(a,b)=>a.length===b.length&&a.every((text,i)=>text===b[i]);
 for(const segment of segments){
  if(!shape(segment,['manifest','parts','indexParts'])||typeof segment.manifest!=='string'||segment.manifest.length>maxChars||!Array.isArray(segment.parts)||!Array.isArray(segment.indexParts)||segment.parts.length+segment.indexParts.length>128)fail();
  for(const list of [segment.parts,segment.indexParts])for(const t of list)if(typeof t!=='string'||t.length>maxChars)fail();
  const m=JSON.parse(segment.manifest);
  if(m?.format!==2||m.afterRevision!==cursor||!validRange(cursor,m.throughRevision,throughRevision))fail();
  const expected=buildSegment(state,cursor,m.throughRevision,maxChars);
  if(segment.manifest!==expected.manifest||!equal(expected.parts,segment.parts)||!equal(expected.indexParts,segment.indexParts))fail();
  for(const text of expected.indexParts)for(const r of JSON.parse(text)){
   const key=r.companyId+':'+r.requestId;if(index.has(key))fail();index.set(key,r.revision);
  }
  cursor=m.throughRevision;
 }
 if(cursor!==throughRevision)fail();
 return Object.freeze({throughRevision,count:cursor,segmentCount:segments.length,lookup(companyId,requestId){
  if(!['jie','dian'].includes(companyId)||typeof requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(requestId))fail();
  const revision=index.get(companyId+':'+requestId);
  return revision===undefined?null:{revision};
 }});
}
