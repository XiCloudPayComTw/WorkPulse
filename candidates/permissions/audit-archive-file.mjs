// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Node 私有候選：保存副本，不裁切現行稽核；所有操作使用同一權限目錄鎖。
import {existsSync,mkdtempSync,readFileSync,writeFileSync,renameSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createAuditArchive,openAuditArchive} from './audit-archive.mjs';
import {decodePartitions} from './partition-codec.mjs';
import {createPermissionStore,DEFAULT_AUDIT_LIMIT,validAuditLimit} from './store.mjs';
const fail=reason=>({ok:false,reason});
const validRevision=(n,limit)=>Number.isSafeInteger(n)&&n>=0&&n<=limit;
const validLimit=n=>Number.isSafeInteger(n)&&n>=256&&n<=40000;
export function createFileAuditArchive({root,repository,readSession,maxChars=40000,stateMaxChars=40000,auditLimit=DEFAULT_AUDIT_LIMIT,beforePublish=()=>{},afterPublish=()=>{}}={}){
 if(!validAuditLimit(auditLimit))throw Error('audit-limit-invalid');
 if(typeof root!=='string'||!root||!validLimit(maxChars)||!validLimit(stateMaxChars)||[repository?.tryLock,repository?.releaseLock,repository?.readBundle,readSession,beforePublish,afterPublish].some(fn=>typeof fn!=='function'))throw Error('archive-repository-invalid');
 const dir=resolve(root),name=n=>'archive-'+String(n).padStart(4,'0');
 const file=(kind,i)=>kind+'-'+String(i).padStart(3,'0')+'.json';
 const readState=()=>decodePartitions(repository.readBundle(),stateMaxChars,auditLimit);
 function load(folder,state,revision){
  const manifest=readFileSync(join(folder,'manifest.json'),'utf8');
  if(manifest.length>maxChars)throw Error('archive-invalid');
  const m=JSON.parse(manifest),a=m?.checks?.length,b=m?.indexChecks?.length;
  if(m?.throughRevision!==revision||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<0||b<0||a+b>128)throw Error('archive-invalid');
  const expected=['manifest.json',...Array.from({length:a},(_,i)=>file('audit',i)),...Array.from({length:b},(_,i)=>file('index',i))].sort();
  if(JSON.stringify(readdirSync(folder).sort())!==JSON.stringify(expected))throw Error('archive-invalid');
  const read=(kind,count)=>Array.from({length:count},(_,i)=>readFileSync(join(folder,file(kind,i)),'utf8'));
  return openAuditArchive({manifest,parts:read('audit',a),indexParts:read('index',b)},state,maxChars,auditLimit);
 }
 function locked(fn,write){
  let held=false,result;
  try{held=repository.tryLock()===true;if(!held)return fail('lock-busy');result=fn();}
  catch{result=fail(write?'archive-result-unknown':'archive-unavailable-or-invalid');}
  finally{if(held)try{repository.releaseLock();}catch{result=fail(write?'archive-result-unknown':'archive-unavailable-or-invalid');}}
  return result;
 }
 // save 僅供可信維護者；跨公司保存包不得作為公開 RPC 或前端資料。
 function save(throughRevision){
  if(!validRevision(throughRevision,auditLimit))return fail('request-invalid');
  return locked(()=>{
   const state=readState();if(throughRevision>state.revision)return fail('request-invalid');
   const destination=join(dir,name(throughRevision));
   if(existsSync(destination)){load(destination,state,throughRevision);return {ok:true,throughRevision,reused:true};}
   const archive=createAuditArchive(state,throughRevision,maxChars,auditLimit),stage=mkdtempSync(join(dir,'stage-'));
   const write=(path,text)=>writeFileSync(join(stage,path),text,{flag:'wx',mode:0o600});
   write('manifest.json',archive.manifest);archive.parts.forEach((text,i)=>write(file('audit',i),text));archive.indexParts.forEach((text,i)=>write(file('index',i),text));
   load(stage,state,throughRevision);beforePublish();
   // 私有目錄、同檔案系統及共享鎖前提下發布完整目錄；不覆寫既有保存包。
   if(existsSync(destination))throw Error('archive-exists');
   renameSync(stage,destination);afterPublish();load(destination,state,throughRevision);
   return {ok:true,throughRevision,reused:false};
  },true);
 }
 function confirm(throughRevision,input){
  if(!validRevision(throughRevision,auditLimit)||!input||!['jie','dian'].includes(input.companyId)||typeof input.requestId!=='string'||!/^[A-Za-z0-9_-]{12,120}$/.test(input.requestId))return fail('request-invalid');
  return locked(()=>{
   const state=readState(),session=readSession();
   const core=createPermissionStore({readSession:()=>session,readState:()=>state,auditLimit,compareAndSwap:()=>{throw Error('read-only');}});
   const access=core.readCompany(input.companyId);if(!access.ok)return fail(access.reason);
   const reader=load(join(dir,name(throughRevision)),state,throughRevision);
   if(!reader.lookup(input.companyId,input.requestId))return fail('archive-range-not-found');
   // 只核對已存在請求；核心仍檢查持有者、原版本、目標及完整變更內容。
   return core.saveMembership(input);
  },false);
 }
 return Object.freeze({save,confirm});
}
