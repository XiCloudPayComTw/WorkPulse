import test from 'node:test';
import assert from 'node:assert/strict';
import {briefWeekday,createDailyBrief,updateDailyBrief,addBriefTask,removeBriefTask,briefValidation,renderDailyBrief} from '../src/features/dispatch/daily-brief.js';
test('date and weekday are deterministic and invalid dates are rejected',()=>{
 assert.equal(briefWeekday('2026-12-09'),'星期三');assert.equal(briefWeekday('2024-02-29'),'星期四');
 assert.equal(briefWeekday('2026-02-29'),'');assert.equal(briefWeekday('2026-12-32'),'');assert.equal(briefWeekday(''),'');
 assert.equal(createDailyBrief('bad').date,'');assert.equal(briefValidation(createDailyBrief('bad')),'請選擇有效日期。');
});
test('each work item has its own people and removal preserves remaining pairs',()=>{
 const first=createDailyBrief('2026-12-09');
 let d=updateDailyBrief(first,'location','工地');d=updateDailyBrief(d,'duration','pm');
 d=updateDailyBrief(d,'work','放樣',0);d=updateDailyBrief(d,'people','甲、乙',0);d=addBriefTask(d);
 assert.equal(briefValidation(d),'請填寫第 2 項的工作內容及對應人員。');
 d=updateDailyBrief(d,'work','清點',1);d=updateDailyBrief(d,'people','丙',1);
 assert.equal(briefValidation(d),'');assert.equal(first.tasks[0].work,'');
 assert.deepEqual(removeBriefTask(d,0).tasks,[{work:'清點',people:'丙'}]);
 assert.equal(removeBriefTask(first,0),first);assert.equal(updateDailyBrief(d,'duration','bad'),d);assert.equal(updateDailyBrief(d,'work','bad',-1),d);
});
test('capture escapes all entered text, preserves full content, and excludes form controls from card',()=>{
 let d=createDailyBrief('2026-12-09');d=updateDailyBrief(d,'location','<img src=x onerror=alert(1)>');d=updateDailyBrief(d,'work','長內容'.repeat(600)+'末尾',0);d=updateDailyBrief(d,'people','甲&乙',0);d=updateDailyBrief(d,'note','<script>危險</script>');
 const html=renderDailyBrief(d,{capture:true}),card=html.slice(html.indexOf('<article'),html.indexOf('</article>'));
 assert.match(card,/&lt;img/);assert.match(card,/甲&amp;乙/);assert.match(card,/末尾/);assert.match(card,/&lt;script&gt;危險/);assert.doesNotMatch(card,/<(?:input|textarea|select|button|script|img)\b/);assert.match(html,/data-action="brief-edit"/);
 assert.match(renderDailyBrief(createDailyBrief('2026-12-09'),{capture:true}),/data-action="brief-preview"/);
});

test('dispatch viewer can select a date and screenshot a saved document, but cannot edit it',()=>{
 const d={date:'2026-12-16',duration:'full',location:'<工地>',tasks:[{work:'工作',people:'甲'}],note:'備註'};
 const html=renderDailyBrief(d,{readOnly:true,captureSaved:true,storagePanel:'<p>歷史</p>'});
 assert.match(html,/data-brief-field="date"/);assert.match(html,/&lt;工地&gt;/);assert.match(html,/data-action="brief-preview"/);assert.match(html,/歷史/);
 assert.doesNotMatch(html,/data-action="brief-(add|remove|reset)"|<textarea|data-brief-field="(?:work|people|location|note|duration)"/);
 assert.doesNotMatch(renderDailyBrief(d,{readOnly:true,captureSaved:false}),/data-action="brief-preview"|&lt;工地&gt;/);
 assert.match(renderDailyBrief(d,{readOnly:true,capture:true,captureSaved:true}),/返回查閱/);
});
