// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 隔離 Node 私有增量保存目錄；現行完整稽核仍是可信來源，不接正式 RPC。
import {mkdtempSync,readFileSync,writeFileSync,renameSync,readdirSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {createAuditSegment,openAuditSegments} from './audit-archive.mjs';
import {decodePartitions} from './partition-codec.mjs';
import {createPermissionStore,DEFAULT_AUDIT_LIMIT,validAuditLimit} from './store.mjs';
const fail=reason=>({ok:false,reason});
const invalid=()=>{throw Error('incremental-invalid');};
const segmentBytes=s=>[s.manifest,...s.parts,...s.indexParts].reduce((n,t)=>n+Buffer.byteLength(t,'utf8'),0);
const validLimit=n=>Number.isSafeInteger(n)&&n>=256&&n<=40000;
const validName=n=>typeof n==='string'&&/^segment-[A-Za-z0-9]{6}$/.test(n);
const shape=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export function createFileAuditSegments({root,repository,readSession,maxChars=40000,stateMaxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT,beforePublish=()=>{},afterPublish=()=>{}}={}){
 if(!validAuditLimit(auditLimit)||!validLimit(maxChars)||!validLimit(stateMaxChars)||typeof root!=='string'||!root||[repository?.tryLock,repository?.releaseLock,repository?.readBundle,readSession,beforePublish,afterPublish].some(fn=>typeof fn!=='function'))throw Error('incremental-repository-invalid');
 const dir=resolve(root),current=join(dir,'current.json');
 const rev=n=>Number.isSafeInteger(n)&&n>=0&&n<=auditLimit;
 const file=(kind,i)=>kind+'-'+String(i).padStart(3,'0')+'.json';
 const state=()=>decodePartitions(repository.readBundle(),stateMaxChars,auditLimit);
 const read=path=>{const t=readFileSync(path,'utf8');if(t.length>maxChars)invalid();return t;};
 function loadSegment(folder,entry){
  const manifest=read(join(folder,'manifest.json')),m=JSON.parse(manifest),a=m?.checks?.length,b=m?.indexChecks?.length;
  if(m?.format!==2||m.afterRevision!==entry.afterRevision||m.throughRevision!==entry.throughRevision||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0||a+b>128)invalid();
  const files=['manifest.json',...Array.from({length:a},(_,i)=>file('audit',i)),...Array.from({length:b},(_,i)=>file('index',i))].sort();
  if(JSON.stringify(readdirSync(folder).sort())!==JSON.stringify(files))invalid();
  return {manifest,parts:Array.from({length:a},(_,i)=>read(join(folder,file('audit',i)))),indexParts:Array.from({length:b},(_,i)=>read(join(folder,file('index',i))))};
 }
 function load(s){
  const pointerText=read(current),index=JSON.parse(pointerText);
  if(!shape(index,['format','throughRevision','segments'])||index.format!==1||!rev(index.throughRevision)||!Array.isArray(index.segments)||index.segments.length>128)invalid();
  const names=new Set();let cursor=0;
  const segments=index.segments.map(e=>{
   if(!shape(e,['name','afterRevision','throughRevision'])||!validName(e.name)||names.has(e.name)||e.afterRevision!==cursor||!rev(e.throughRevision)||e.throughRevision<=cursor)invalid();
   names.add(e.name);cursor=e.throughRevision;return loadSegment(join(dir,e.name),e);
  });
  if(cursor!==index.throughRevision)invalid();
  return {index,segments,pointerBytes:Buffer.byteLength(pointerText,'utf8'),reader:openAuditSegments(segments,s,cursor,maxChars,auditLimit)};
 }
 function locked(fn,write){
  let held=false,result;
  try{held=repository.tryLock()===true;if(!held)return fail('lock-busy');result=fn();}
  catch{result=fail(write?'archive-result-unknown':'archive-unavailable-or-invalid');}
  finally{if(held)try{repository.releaseLock();}catch{result=fail(write?'archive-result-unknown':'archive-unavailable-or-invalid');}}
  return result;
 }
 function initialize(){
  return locked(()=>{
   state();if(readdirSync(dir).length)return fail('repository-not-empty');
   writeFileSync(current,JSON.stringify({format:1,throughRevision:0,segments:[]}),{flag:'wx',mode:0o600});
   return {ok:true,throughRevision:0};
  },true);
 }
 // 預檢及實際追加共用容量規則；預檢結果不保留空間或鎖。
 const validRequest=(expected,throughRevision)=>rev(expected)&&rev(throughRevision)&&throughRevision>expected;
 const nextPointer=(index,entry)=>JSON.stringify({format:1,throughRevision:entry.throughRevision,segments:[...index.segments,entry]});
 function plan(s,loaded,expected,throughRevision){
  const {index}=loaded,last=index.segments.at(-1);
  if(index.throughRevision===throughRevision&&last?.afterRevision===expected)return {ok:true,throughRevision,reused:true};
  if(index.throughRevision!==expected)return fail('archive-boundary-conflict');
  if(throughRevision>s.revision)return fail('request-invalid');
  if(index.segments.length>=128)return fail('archive-capacity');
  let segment;
  try{segment=createAuditSegment(s,expected,throughRevision,maxChars,auditLimit);}
  catch(e){if(e?.message==='archive-capacity')return fail('archive-capacity');throw e;}
  // 實際 mkdtemp 名稱固定為 segment- 加六個 ASCII 字元，指標長度相同。
  const pointer=nextPointer(index,{name:'segment-AAAAAA',afterRevision:expected,throughRevision});
  if(pointer.length>maxChars)return fail('archive-capacity');
  return {ok:true,segment,pointer};
 }
 function preflight(expected,throughRevision){
  if(!validRequest(expected,throughRevision))return fail('request-invalid');
  return locked(()=>{
   const s=state(),loaded=load(s),p=plan(s,loaded,expected,throughRevision);
   if(!p.ok||p.reused)return p;
   const {index,segments,pointerBytes}=loaded,names=new Set(index.segments.map(e=>e.name));
   const referencedSegmentBytes=segments.reduce((n,v)=>n+segmentBytes(v),0),newSegmentBytes=segmentBytes(p.segment),nextPointerBytes=Buffer.byteLength(p.pointer,'utf8');
   return {ok:true,throughRevision,segmentCount:index.segments.length,remainingSegmentsAfterAppend:127-index.segments.length,
    currentPointerBytes:pointerBytes,referencedSegmentBytes,newSegmentBytes,nextPointerBytes,
    temporaryAdditionalBytes:newSegmentBytes+nextPointerBytes,
    projectedReferencedBytes:referencedSegmentBytes+newSegmentBytes+nextPointerBytes,
    unreferencedCount:readdirSync(dir).filter(n=>validName(n)&&!names.has(n)).length};
  },false);
 }
 // expected 是可信維護者明確確認的既有保存邊界；不從目錄掃描推測最新版本。
 function append(expected,throughRevision){
  if(!validRequest(expected,throughRevision))return fail('request-invalid');
  return locked(()=>{
   const s=state(),loaded=load(s),{index,segments}=loaded,p=plan(s,loaded,expected,throughRevision);
   if(!p.ok||p.reused)return p;
   const {segment}=p;
   const folder=mkdtempSync(join(dir,'segment-')),entry={name:basename(folder),afterRevision:expected,throughRevision};
   if(!validName(entry.name))invalid();
   const write=(p,t)=>writeFileSync(join(folder,p),t,{flag:'wx',mode:0o600});
   write('manifest.json',segment.manifest);segment.parts.forEach((t,i)=>write(file('audit',i),t));segment.indexParts.forEach((t,i)=>write(file('index',i),t));
   openAuditSegments([...segments,loadSegment(folder,entry)],s,throughRevision,maxChars,auditLimit);
   const next=nextPointer(index,entry);
   if(next.length>maxChars)return fail('archive-capacity');
   write('pointer.next',next);beforePublish();
   // 同檔案系統 rename 是唯一發布點；未引用的區段保留且不讀取。
   renameSync(join(folder,'pointer.next'),current);afterPublish();load(s);
   return {ok:true,throughRevision,reused:false};
  },true);
 }
 function inspect(expected){
  if(!rev(expected))return fail('request-invalid');
  return locked(()=>{
   const {index,reader}=load(state());
   if(index.throughRevision!==expected)return fail('archive-boundary-conflict');
   const names=new Set(index.segments.map(e=>e.name));
   return {ok:true,throughRevision:reader.throughRevision,segmentCount:reader.segmentCount,unreferencedCount:readdirSync(dir).filter(n=>validName(n)&&!names.has(n)).length};
  },false);
 }
 function confirm(expected,input){
  if(!rev(expected)||!input||!['jie','dian'].includes(input.companyId)||typeof input.requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(input.requestId))return fail('request-invalid');
  return locked(()=>{
   const s=state(),session=readSession(),core=createPermissionStore({readSession:()=>session,readState:()=>s,auditLimit,compareAndSwap:()=>{throw Error('read-only');}});
   const access=core.readCompany(input.companyId);if(!access.ok)return fail(access.reason);
   const {index,reader}=load(s);if(index.throughRevision!==expected)return fail('archive-boundary-conflict');
   if(!reader.lookup(input.companyId,input.requestId))return fail('archive-range-not-found');
   return core.saveMembership(input);
  },false);
 }
 return Object.freeze({initialize,preflight,append,inspect,confirm});
}
