import test from 'node:test';
import assert from 'node:assert/strict';
import {BRIEF_KEY,saveBrief,readBriefs,renderBriefHistory} from '../demo-preview/dispatch-history.mjs';
import {createPreviewStorage} from '../demo-preview/preview-storage.mjs';
test('dispatch history saves one record per day, rejects stale overwrite and persists separately',()=>{
 const m=new Map(),backing={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
 const s=createPreviewStorage({},backing),draft={date:'2026-12-16',duration:'full',location:'模擬案場',tasks:[{work:'測試工作',people:'測試人員'}],note:''};
 assert.equal(saveBrief(s,draft,0).revision,1);assert.throws(()=>saveBrief(s,draft,0));
 assert.equal(saveBrief(s,{...draft,note:'更新'},1).revision,2);
 const reloaded=createPreviewStorage({},backing);assert.equal(readBriefs(reloaded).length,1);assert.equal(readBriefs(reloaded)[0].draft.note,'更新');
 assert.ok(s.isPersisted(BRIEF_KEY));assert.equal(m.has(BRIEF_KEY),false);
 assert.match(renderBriefHistory(reloaded,'2026-12'),/name="preview-brief-day"/);
 assert.doesNotMatch(renderBriefHistory(reloaded,'2026-11'),/測試工作/);
 assert.throws(()=>saveBrief(s,{...draft,location:''},2));
});
