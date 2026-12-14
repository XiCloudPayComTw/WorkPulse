// 隔離容量量測：合成完整稽核格式，不執行真實交易或連線。
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createInitialPermissionState,encodePermissionState,MAX_AUDIT_LIMIT} from '../../candidates/permissions/store.mjs';
import {encodePartitions,decodePartitions} from '../../candidates/permissions/partition-codec.mjs';
import {createAuditArchive,openAuditArchive} from '../../candidates/permissions/audit-archive.mjs';
import {syntheticDirectory} from './permission-capacity.mjs';
const NOW='2026-12-14T00:00:00.000Z';
const selection=m=>({active:m.active,roles:m.roles.slice().sort(),grants:m.grants.slice().sort()});
export function syntheticHistory(count,profile,revision){
 if(!Number.isSafeInteger(revision)||revision<0||revision>MAX_AUDIT_LIMIT)throw Error('revision-invalid');
 const state=createInitialPermissionState(syntheticDirectory(count,profile));
 for(let i=0;i<revision;i++){
  const m=state.directory.memberships[i%count],before=selection(m);
  m.active=!m.active;
  state.audit.push({revision:i+1,companyId:m.companyId,employeeId:m.employeeId,requestId:'scale-audit-'+String(i+1).padStart(8,'0'),actor:'owner@example.test',at:NOW,before,after:selection(m)});
 }
 state.revision=revision;
 encodePermissionState(state,MAX_AUDIT_LIMIT);
 return state;
}
function sizes(manifest,parts){
 const texts=[manifest,...parts];
 return {ok:true,parts:parts.length,manifestChars:manifest.length,largestChars:Math.max(...texts.map(t=>t.length)),totalChars:texts.reduce((n,t)=>n+t.length,0),utf8Bytes:texts.reduce((n,t)=>n+Buffer.byteLength(t,'utf8'),0)};
}
function attempt(fn,reason){
 try{return fn();}catch(e){if(e.message!==reason)throw e;return {ok:false,reason};}
}
export function measurePartitionScale(count,profile,checkpoints=[0,1000,2500,5000],maxChars=40000){
 if(!Array.isArray(checkpoints)||!checkpoints.length||checkpoints.some((n,i)=>!Number.isSafeInteger(n)||n<0||n>MAX_AUDIT_LIMIT||(i>0&&n<=checkpoints[i-1])))throw Error('checkpoints-invalid');
 if(!Number.isSafeInteger(maxChars)||maxChars<256||maxChars>40000)throw Error('capacity-invalid');
 let cumulative=0,previousSucceeded=true;
 const rows=checkpoints.map(revision=>{
  const state=syntheticHistory(count,profile,revision),serialized=encodePermissionState(state,MAX_AUDIT_LIMIT);
  const snapshot=attempt(()=>{
   const b=encodePartitions(state,maxChars,MAX_AUDIT_LIMIT);
   assert.deepEqual(decodePartitions(b,maxChars,MAX_AUDIT_LIMIT),state);
   return sizes(b.manifest,b.parts);
  },'partition-capacity');
  const archive=attempt(()=>{
   const a=createAuditArchive(state,revision,maxChars,MAX_AUDIT_LIMIT),reader=openAuditArchive(a,state,maxChars,MAX_AUDIT_LIMIT);
   assert.equal(reader.count,revision);
   for(const r of revision?[state.audit[0],state.audit.at(-1)]:[])assert.deepEqual(reader.lookup(r.companyId,r.requestId),{revision:r.revision});
   return {...sizes(a.manifest,[...a.parts,...a.indexParts]),auditParts:a.parts.length,indexParts:a.indexParts.length};
  },'archive-capacity');
  if(archive.ok)cumulative+=archive.utf8Bytes;else previousSucceeded=false;
  return {revision,snapshotChars:serialized.length,snapshotUtf8Bytes:Buffer.byteLength(serialized,'utf8'),snapshot,archive,
   cumulativePrefixArchiveBytes:previousSucceeded?cumulative:null,
   duplicatePrefixBytes:previousSucceeded?cumulative-archive.utf8Bytes:null};
 });
 return {count,profile,maxChars,rows};
}
export function partitionScaleReport(){
 return {synthetic:true,scope:'Node format roundtrip and archive payload bytes; no real transactions, disk overhead or Google Sheets measurement',unit:'UTF-16 code units and UTF-8 bytes',auditLimit:MAX_AUDIT_LIMIT,maxParts:128,scenarios:[5,100,500].flatMap(n=>['compact','expanded'].map(p=>measurePartitionScale(n,p)))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const report=partitionScaleReport(),out='artifacts/permission-candidate';
 await mkdir(out,{recursive:true});await writeFile(out+'/permission-partition-scale.json',JSON.stringify(report,null,2)+'\n');
 console.log('PERMISSION PARTITION SCALE '+JSON.stringify(report));
}
