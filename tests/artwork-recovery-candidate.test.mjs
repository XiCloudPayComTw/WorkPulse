// 使用真實 SHA-256 及 GAS/Drive 替身，驗證私人備份保存與隔離副本寫入。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as server from '../src/features/artwork/server-entry.js';
const source=['ArtworkCandidate.gs','ArtworkRecoveryCandidate.gs'].map(p=>readFileSync(new URL('../apps-script/artwork/'+p,import.meta.url),'utf8')).join('\n');
const hash=text=>createHash('sha256').update(text,'utf8').digest('hex');
// 工作簿與 Drive 全部為虛構替身；記錄每次寫入及鎖狀態，來源不得被寫入。
function harness(){
 const owner='owner@example.test',user={getEmail:()=>owner},other={getEmail:()=> 'other@example.test'};
 let active=owner,locked=false,failFlush=false,shared=false,wrongParent=false,serial=0,sourceWrites=0,copyWrites=0;
 const scope=hash('workpulse:jie:artwork:source');
 const events=[{revision:1,actor:owner,occurredAt:'2026-12-11T00:00:00Z',input:{companyId:'jie',requestId:'backup-request-1',expectedRevision:0,command:{type:'store.add',id:'s',name:'=虛構店'}}}];
 const sourceRows=[['workpulse:jie:artwork:events:v1'],...events.map(e=>[JSON.stringify(e)])],copyRows=[['workpulse:jie:artwork:recovery:v1:'+scope]];
 const props={WORKPULSE_ARTWORK_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'source',WORKPULSE_ARTWORK_BACKUP_FOLDER_ID:'folder',WORKPULSE_ARTWORK_RECOVERY_ENABLED:'true',WORKPULSE_ARTWORK_RECOVERY_SHEET_ID:'copy'};
 const propsApi={getProperty:k=>props[k]};
 const files=new Map(),opened=[];
 const iterator=items=>{let i=0;return {hasNext:()=>i<items.length,next:()=>items[i++]};};
 const privateMeta=id=>({getId:()=>id,getOwner:()=>user,isTrashed:()=>false,getSharingAccess:()=> 'PRIVATE',getEditors:()=>shared?[other]:[],getViewers:()=>[]});
 const folder={...privateMeta('folder'),createFile(blob){
  assert.equal(locked,true);const id='backup-'+(++serial),file={...privateMeta(id),getParents:()=>iterator([wrongParent?{getId:()=> 'other'}:folder]),getMimeType:()=> 'application/json',getSize:()=>Buffer.byteLength(blob.text),getBlob:()=>({getDataAsString:()=>file.text}),text:blob.text};
  files.set(id,file);return file;
 }};
 files.set('copy',{...privateMeta('copy'),getParents:()=>iterator([wrongParent?{getId:()=> 'other'}:folder])});
 const makeSheet=(rows,isCopy)=>({getLastRow:()=>rows.length,getLastColumn:()=>1,getMaxRows:()=>1001,getRange:(r,c,n,w)=>({
  getValues:()=>rows.slice(r-1,r-1+n).map(x=>x.slice(c-1,c-1+w)),
  setValues:values=>{assert.equal(locked,true);if(!isCopy){sourceWrites++;throw Error('source write');}copyWrites++;assert.equal(r,2);rows.push(...values.map(x=>[...x]));}
 })});
 const src=makeSheet(sourceRows,false),dst=makeSheet(copyRows,true);
 const control={},cfg={adminEmail:owner,domain:'example.test',sheetId:'main'};
 const vmScope=vm.createContext({WorkPulseArtworkServer:server,wpUnified_:()=>true,wpFieldMode_:()=> 'shared-code',wpSharedExecution_:()=>cfg,
  wpPrimaryOwnerAssert_:()=>{if(active!==owner)throw Error('持有者限定');return cfg;},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>user},
  PropertiesService:{getScriptProperties:()=>propsApi},wsBook_:()=>control,wpSheet_:()=>({}),wpRows_:()=>[{spreadsheetId:'month'}],
  DriveApp:{Access:{PRIVATE:'PRIVATE'},getFolderById:id=>{assert.equal(id,'folder');return folder;},getFileById:id=>{if(!files.has(id))throw Error('不存在');return files.get(id);}},
  Utilities:{DigestAlgorithm:{SHA_256:'SHA_256'},Charset:{UTF_8:'UTF_8'},computeDigest:(alg,text)=>Array.from(Buffer.from(hash(text),'hex')),newBlob:(text,mime,name)=>({text,mime,name})},
  SpreadsheetApp:{openById:id=>{opened.push(id);if(id==='source')return {getSheetByName:n=>n==='ArtworkEvents'?src:null};if(id==='copy')return {getSheets:()=>[dst],getSheetByName:n=>n==='ArtworkRecoveryEvents'?dst:null};throw Error('非核定工作簿');},flush:()=>{if(failFlush)throw Error('回應遺失');}},
  LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{assert.equal(locked,true);locked=false;}})}
 });
 vm.runInContext(source,vmScope);
 const context={companyId:'jie'};
 return {props,files,sourceRows,copyRows,opened,scope,save:()=>vmScope.wpArtworkCandidateSaveBackup_(context),restore:id=>vmScope.wpArtworkCandidateRestoreCopy_(context,id),share:v=>{shared=v;},parent:v=>{wrongParent=v;},fail:v=>{failFlush=v;},identity:v=>{active=v;},counts:()=>({sourceWrites,copyWrites,locked})};
}
// 備份讀回校驗、保留原請求與稽核；復原只開啟目的地，即使來源已損壞。
test('私人備份保存及隔離復原讀回',()=>{
 const h=harness(),b=h.save();assert.equal(b.verified,true);assert.equal(b.revision,1);
 const original=h.sourceRows[1][0];h.sourceRows[1][0]='損毀來源';h.opened.length=0;
 const r=h.restore(b.fileId);assert.equal(r.verified,true);assert.equal(r.isolated,true);assert.equal(r.revision,1);
 assert.equal(h.copyRows[1][0],original);assert.equal(h.sourceRows[1][0],'損毀來源');
 assert.deepEqual(h.opened,['copy']);assert.deepEqual(h.counts(),{sourceWrites:0,copyWrites:1,locked:false});
 assert.throws(()=>h.restore(b.fileId),/禁止覆寫/);assert.equal(h.copyRows.length,2);
});
// 非持有者、共享資料夾、非直屬檔案及未啟用不得保存或復原。
test('私人資源與持有者守衛',()=>{
 const h=harness();h.identity('staff@example.test');assert.throws(h.save,/持有者/);
 h.identity('owner@example.test');h.share(true);assert.throws(h.save,/私人資源/);
 h.share(false);const b=h.save();h.parent(true);assert.throws(()=>h.restore(b.fileId),/核定/);h.parent(false);
 h.props.WORKPULSE_ARTWORK_RECOVERY_ENABLED='false';assert.throws(()=>h.restore(b.fileId),/尚未啟用/);
 assert.equal(h.copyRows.length,1);assert.equal(h.counts().locked,false);
});
// 檔案改寫、來源範圍錯誤、控制表/月檔及正式來源均不得作目的地。
test('備份校驗與目的地隔離',()=>{
 const h=harness(),b=h.save(),file=h.files.get(b.fileId),original=file.text;
 const changed=JSON.parse(original);changed.events[0].input.command.name='改寫';file.text=JSON.stringify(changed);
 assert.throws(()=>h.restore(b.fileId),/校驗/);file.text=original;
 for(const id of ['main','source','month']){h.props.WORKPULSE_ARTWORK_RECOVERY_SHEET_ID=id;assert.throws(()=>h.restore(b.fileId),/獨立|月檔/);}
 h.props.WORKPULSE_ARTWORK_RECOVERY_SHEET_ID='copy';h.copyRows[0][0]='workpulse:jie:artwork:events:v1';assert.throws(()=>h.restore(b.fileId),/專用副本/);
 assert.equal(h.counts().copyWrites,0);assert.equal(h.counts().locked,false);
});
// 寫入已完成但 flush 回應遺失時，保留副本以供人工核對，拒絕重複寫入。
test('復原回應遺失不自動覆寫或清除',()=>{
 const h=harness(),b=h.save();h.fail(true);assert.throws(()=>h.restore(b.fileId),/回應遺失/);
 assert.equal(h.copyRows.length,2);assert.equal(h.counts().locked,false);
 h.fail(false);assert.throws(()=>h.restore(b.fileId),/禁止覆寫/);
 assert.equal(h.counts().copyWrites,1);assert.equal(h.counts().sourceWrites,0);
});
