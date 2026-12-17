import test from 'node:test';
import assert from 'node:assert/strict';
import {renderBriefStorage,validStoredDraft,validateBriefRecord,validateBriefHistory,briefExpectedRevision,briefIsSaved} from '../src/features/dispatch/storage.js';
const date='2026-12-09',draft={date,duration:'full',location:'工地',tasks:[{work:'放樣',people:'甲、乙'}],note:''};
const r={companyId:'dian',version:1,date,revision:1,draft,updatedAt:'2026-12-09T03:00:00Z'};
test('brief storage validates content, scope and revisions without assuming another date is loaded',()=>{
 assert.equal(validStoredDraft(draft),true);assert.equal(validStoredDraft({...draft,tasks:[]}),false);assert.equal(validStoredDraft({...draft,note:'x'.repeat(1001)}),false);
 assert.equal(validateBriefRecord(r,date),r);assert.equal(briefExpectedRevision(r,date),1);assert.equal(briefExpectedRevision(r,'2026-12-10'),0);
 assert.equal(briefIsSaved(r,draft),true);assert.equal(briefIsSaved(r,{...draft,note:'edit'}),false);
 assert.throws(()=>validateBriefRecord({...r,companyId:'jie'},date),/異常/);
 assert.throws(()=>validateBriefRecord({...r,date:'2026-12-10'},'2026-12-10'),/異常/);
});
test('history rejects duplicate and out-of-month records',()=>{
 const row={date,location:'工地',duration:'full',taskCount:1,revision:1,updatedAt:r.updatedAt};
 const h={companyId:'dian',version:1,month:'2026-12',records:[row]};
 assert.equal(validateBriefHistory(h,h.month),h);
 assert.throws(()=>validateBriefHistory({...h,records:[row,row]},h.month),/異常/);
 assert.throws(()=>validateBriefHistory({...h,records:[{...row,date:'2026-11-09'}]},h.month),/異常/);
});

test('viewer history retains date query and read controls, never save',()=>{
 const a={saved:r,busy:false,error:'',message:'',pending:null,history:null};
 const html=renderBriefStorage(a,draft,false,{readOnly:true});
 assert.match(html,/data-action="brief-store-load"/);assert.match(html,/data-action="brief-store-history"/);assert.doesNotMatch(html,/data-action="brief-store-save"/);
 assert.doesNotMatch(renderBriefStorage(a,draft,false),/data-action="brief-store-save"/);
});
