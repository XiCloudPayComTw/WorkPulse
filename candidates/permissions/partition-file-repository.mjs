// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 僅供 Node 本機隔離候選。所有讀寫者共享同一目錄鎖；不是 GAS 或分散式交易。
import {closeSync,existsSync,openSync,readFileSync,writeFileSync,renameSync,mkdtempSync,readdirSync,unlinkSync} from 'node:fs';
import {basename,join,resolve} from 'node:path';
import {encodePartitions,decodePartitions} from './partition-codec.mjs';
import {encodePermissionState,DEFAULT_AUDIT_LIMIT,validAuditLimit} from './store.mjs';
const validGeneration=name=>typeof name==='string'&&/^generation-[A-Za-z0-9]{6}$/.test(name);
const partName=i=>'part-'+String(i).padStart(3,'0')+'.json';
export function createFilePermissionRepository(root,{maxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT,beforePublish=()=>{},afterPublish=()=>{}}={}){
 if(!validAuditLimit(auditLimit))throw Error('audit-limit-invalid');
 if(typeof root!=='string'||!root||!Number.isSafeInteger(maxChars)||maxChars<256||maxChars>40000||typeof beforePublish!=='function'||typeof afterPublish!=='function')throw Error('repository-invalid');
 const dir=resolve(root),lockPath=join(dir,'lock'),current=join(dir,'current');let fd;
 function requireLock(){if(fd===undefined)throw Error('lock-required');}
 function tryLock(){if(fd!==undefined)return false;try{fd=openSync(lockPath,'wx',0o600);return true;}catch(e){if(e.code==='EEXIST')return false;throw e;}}
 function releaseLock(){requireLock();closeSync(fd);fd=undefined;unlinkSync(lockPath);}
 function readGeneration(name){
  if(!validGeneration(name))throw Error('generation-invalid');
  const folder=join(dir,name),manifest=readFileSync(join(folder,'manifest.json'),'utf8');
  if(manifest.length>maxChars)throw Error('manifest-capacity');
  const index=JSON.parse(manifest),count=index?.checks?.length;
  if(!Number.isSafeInteger(count)||count<0||count>128)throw Error('manifest-invalid');
  const parts=Array.from({length:count},(_,i)=>readFileSync(join(folder,partName(i)),'utf8'));
  const bundle={manifest,parts};encodePermissionState(decodePartitions(bundle,maxChars,auditLimit),auditLimit);return bundle;
 }
 function readBundle(){requireLock();return readGeneration(readFileSync(current,'utf8'));}
 function publish(bundle){
  requireLock();encodePermissionState(decodePartitions(bundle,maxChars,auditLimit),auditLimit);
  const folder=mkdtempSync(join(dir,'generation-')),name=basename(folder);
  writeFileSync(join(folder,'manifest.json'),bundle.manifest,{flag:'wx',mode:0o600});
  bundle.parts.forEach((text,i)=>writeFileSync(join(folder,partName(i)),text,{flag:'wx',mode:0o600}));
  const checked=readGeneration(name);
  if(checked.manifest!==bundle.manifest||checked.parts.length!==bundle.parts.length||checked.parts.some((text,i)=>text!==bundle.parts[i]))throw Error('stage-mismatch');
  const pointer=join(folder,'pointer.next');writeFileSync(pointer,name,{flag:'wx',mode:0o600});
  beforePublish();
  // 同檔案系統 rename 是唯一發布點；先前世代不覆寫，未發布世代不被讀取。
  renameSync(pointer,current);afterPublish();return true;
 }
 function initialize(state){
  requireLock();if(readdirSync(dir).some(name=>name!=='lock'))throw Error('repository-not-empty');
  if(state?.revision!==0)throw Error('initial-revision-required');
  return publish(encodePartitions(state,maxChars,auditLimit));
 }
 function replaceBundle(bundle){
  requireLock();const previous=decodePartitions(readBundle(),maxChars,auditLimit),next=decodePartitions(bundle,maxChars,auditLimit);
  if(next.revision!==previous.revision+1)throw Error('revision-invalid');
  return publish(bundle);
 }
 // 唯讀檢查：不可依據舊世代自動復原，也不能把稽核前綴一致視為已發布證明。
 function inspectHistory(){
  requireLock();
  const names=readdirSync(dir).sort(),generations=names.filter(validGeneration);
  if(generations.length>2048)throw Error('history-scan-capacity');
  let currentName=null,currentState=null,currentStatus='invalid';
  try{
   const pointer=readFileSync(current,'utf8');
   if(validGeneration(pointer)){currentName=pointer;currentState=decodePartitions(readGeneration(pointer),maxChars,auditLimit);currentStatus='valid';}
  }catch{/* 不猜測其他世代為現行版本。 */}
  const rows=generations.map(name=>{
   const staged=existsSync(join(dir,name,'pointer.next'));
   const row={generation:name,current:name===currentName,staged,valid:false,revision:null,auditCount:null,relation:'unverified'};
   try{
    const state=decodePartitions(readGeneration(name),maxChars,auditLimit);
    Object.assign(row,{valid:true,revision:state.revision,auditCount:state.audit.length});
    if(row.current)row.relation='current';
    else if(staged)row.relation='staged-unpublished';
    else if(currentState){
     const prefix=state.revision<=currentState.revision&&state.audit.every((entry,i)=>JSON.stringify(entry)===JSON.stringify(currentState.audit[i]));
     row.relation=state.revision===currentState.revision&&JSON.stringify(state)===JSON.stringify(currentState)?'same-state-unverified':state.revision<currentState.revision&&prefix?'older-audit-prefix':'divergent-or-newer';
    }
   }catch{/* 損毀世代只記錄狀態，不輸出內容。 */}
   return row;
  });
  return {currentStatus,currentGeneration:currentName,currentRevision:currentState?.revision??null,generationCount:rows.length,unexpectedEntries:names.filter(name=>name!=='current'&&name!=='lock'&&!validGeneration(name)).length,rows,automaticRestore:false};
 }
 return Object.freeze({tryLock,releaseLock,readBundle,replaceBundle,initialize,inspectHistory});
}
