import test from 'node:test';
import assert from 'node:assert/strict';
import {createDailyBrief,renderDailyBrief} from '../src/features/dispatch/daily-brief.js';
import {renderBriefStorage} from '../src/features/dispatch/storage.js';
import {renderRosterPanel} from '../src/features/dispatch/roster.js';
import {renderMemberPanel} from '../src/features/dispatch/members.js';
const draft={...createDailyBrief('2026-12-09'),location:'工地 <測試>',tasks:[{work:'放樣',people:'人員 A'}]};
test('brief storage visual state follows actual save and pending status',()=>{
 const saved={date:draft.date,revision:2,draft};
 const cases=[
  [{},false,'idle','尚未載入已存工作單'],
  [{},true,'dirty','尚未儲存'],
  [{saved},false,'saved','已儲存 · 版本 2'],
  [{saved,pending:{}},true,'pending','儲存結果待核對／可重送原請求'],
  [{saved:{...saved,draft:{...draft,location:'舊地點'}}},true,'dirty','尚未儲存']
 ];
 for(const [state,dirty,kind,label] of cases){
  const html=renderBriefStorage(state,draft,dirty);
  assert.ok(html.includes('data-brief-storage-state="'+kind+'"'));
  assert.ok(html.includes(label));
  assert.ok(!html.includes('data-action="brief-store-save"'));
 }
});
test('brief management is visually distinct but never included in capture',()=>{
 const rosterPanel=renderRosterPanel({})+renderMemberPanel({});
 const storagePanel=renderBriefStorage({},draft,true);
 const edit=renderDailyBrief(draft,{rosterPanel,storagePanel,storageEnabled:true});
 assert.match(edit,/data-brief-panel="roster"/);
 assert.match(edit,/data-brief-panel="members"/);
 assert.match(edit,/尚未開放員工登入或工作單資料/);
 assert.match(edit,/data-action="brief-preview"/);
 assert.doesNotMatch(edit,/data-action="brief-store-save"/);
 const capture=renderDailyBrief(draft,{capture:true,rosterPanel,storagePanel,captureSaved:false});
 assert.match(capture,/未儲存草稿/);
 assert.match(capture,/工地 &lt;測試&gt;/);
 assert.doesNotMatch(capture,/<(?:input|select|textarea)|data-brief-panel|data-brief-storage-state|brief-store-save|wp-brief-editor/);
 assert.match(capture,/data-action="brief-edit"/);
});
