import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {kitPaths,verifyAcceptanceKit} from '../candidates/migration/verify-acceptance-kit.mjs';
test('kit verifies exact commit and files, rejects altered file or extra file',async()=>{
 const root=await mkdtemp(join(tmpdir(),'wp-kit-')),commit='a'.repeat(40),files={};
 try{
  for(const p of kitPaths){
   let text='fixture';
   if(p.endsWith('template.json')){
    const prefix=p.startsWith('jie')?'WP_FIXED_LAB_':'WP_FIXED_DIAN_LAB_';
    text=JSON.stringify({[prefix+'OWNER']:'<OWNER_GOOGLE_EMAIL>',[prefix+'ACCESS_CODE']:'<NEW_ISOLATED_ACCESS_CODE>',[prefix+'SIGNING_KEY']:'<NEW_ISOLATED_SIGNING_KEY>',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'false',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'false',WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES:'false',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'false',WP_FIXED_DIAN_LAB_DISPATCH_WRITES:'false'});
   }
   await mkdir(dirname(join(root,p)),{recursive:true});await writeFile(join(root,p),text);files[p]=createHash('sha256').update(text).digest('hex');
  }
  await writeFile(join(root,'manifest.json'),JSON.stringify({version:1,kind:'isolated-acceptance-kit',production:false,candidateCommit:commit,month:'2026-12',files}));
  assert.equal((await verifyAcceptanceKit(root,commit)).verified,true);
  await assert.rejects(verifyAcceptanceKit(root,'b'.repeat(40)),/manifest/);
  await writeFile(join(root,'extra'),'extra');await assert.rejects(verifyAcceptanceKit(root,commit),/unexpected/);await rm(join(root,'extra'));
  await writeFile(join(root,'jie/Code.gs'),'altered');await assert.rejects(verifyAcceptanceKit(root,commit),/digest/);
 }finally{await rm(root,{recursive:true,force:true});}
});
