import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dispatchHistorySource} from '../demo-preview/dispatch-history-source.mjs';

test('isolated preview adapter retains the formal readonly policy and adds local-only history',()=>{
 const main=readFileSync(new URL('../src/app/main.js',import.meta.url),'utf8');
 const transformed=dispatchHistorySource(main);
 const formal="storagePanel:isCloud&&companyPreviewAllowed()?renderBriefStorage(dispatchStorage,dispatchDraft,dispatchDirty,{readOnly:!dispatchCanWrite()}):''";
 const preview="storagePanel:isCloud&&companyPreviewAllowed()?renderBriefStorage(dispatchStorage,dispatchDraft,dispatchDirty,{readOnly:!dispatchCanWrite()}):!isCloud?renderBriefSave(dispatchStorage.saved,dispatchDraft):''";
 assert.ok(main.includes(formal));assert.ok(transformed.includes(preview));
 assert.ok(transformed.includes("if(state.view==='dispatch'&&!isCloud&&(action.startsWith('brief-local-')||(action==='brief-preview'"));
 assert.ok(transformed.includes("dispatchEmployee()?await cloudCall('wpDispatchAccess'"));
 assert.ok(!main.includes('brief-local-save'));assert.ok(!main.includes('demo-preview/dispatch-history.mjs'));
 assert.doesNotThrow(()=>new Function(transformed.replace(/^import\s+[^\n]+\n/gm,'')));
 assert.throws(()=>dispatchHistorySource(main.replace(formal,'storagePanel:null')),/Preview dispatch source changed/);
});
