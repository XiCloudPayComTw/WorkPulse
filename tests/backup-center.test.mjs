import test from 'node:test';
import assert from 'node:assert/strict';
import {backupCenterState,startBackupBatch,continueBackupBatch,renderBackupCenter,checkRestoreIsolation} from '../src/features/admin/backup-center.js';
test('all backup stops on unknown result, resumes same request ID and verifies final plan',async()=>{
 const old=globalThis.google,seen=[];let fail=true;
 const plan={readOnly:true,folderConfigured:true,targets:['control','2026-11','2026-12'],pausedAt:'2026-11-26T00:00:00Z'};
 try{
  globalThis.google={script:{run:{withSuccessHandler(fn){this.ok=fn;return this;},withFailureHandler(fn){this.fail=fn;return this;},wpOwnerBackupPlan(){this.ok(plan);},wpOwnerBackupWorkbook(input){seen.push({...input});if(input.target==='2026-11'&&fail){fail=false;this.fail({message:'timeout'});return;}this.ok({ok:true,target:input.target,name:'backup-'+input.target,sheets:[]});}}}};
  await startBackupBatch('all');assert.deepEqual(backupCenterState.job.items.map(x=>x.status),['done','unconfirmed','pending']);assert.equal(seen.length,2);
  await continueBackupBatch();assert.equal(seen[1].requestId,seen[2].requestId);assert.equal(seen[3].target,'2026-12');assert.equal(seen[0].requiredPausedAt,plan.pausedAt);
  assert.ok(backupCenterState.job.completedAt);assert.match(renderBackupCenter('2026-11'),/3 \/ 3 檔已確認/);
 }finally{if(old===undefined)delete globalThis.google;else globalThis.google=old;Object.assign(backupCenterState,{busy:false,plan:null,job:null,error:'',comparison:null,month:''});}
});

test('restore isolation UI accepts only read-only batch results, never claims production verified',async()=>{
 const old=globalThis.google,seen=[];
 let answer={readOnly:true,productionVerified:false,indexDisjoint:true,totalIndexed:13,checked:1,ok:true,nextFromMonth:'2026-01',results:[{month:'2026-02',ok:true}]};
 try{
  globalThis.google={script:{run:{withSuccessHandler(fn){this.ok=fn;return this;},withFailureHandler(){return this;},wpOwnerRestoreIsolation(input){seen.push(input);this.ok(answer);}}}};
  await checkRestoreIsolation(' independent-control ','2026-02');assert.deepEqual(seen[0],{controlId:'independent-control',fromMonth:'2026-02'});
  assert.match(renderBackupCenter('2026-02'),/下一批從 2026-01/);assert.match(renderBackupCenter('2026-02'),/不代表正式營運驗收/);
  assert.doesNotMatch(renderBackupCenter('2026-02'),/independent-control/);
  answer={...answer,productionVerified:true};await checkRestoreIsolation('independent-control');
  assert.equal(backupCenterState.isolation,null);assert.match(backupCenterState.error,/格式錯誤/);
 }finally{if(old===undefined)delete globalThis.google;else globalThis.google=old;Object.assign(backupCenterState,{busy:false,isolation:null,error:''});}
});
