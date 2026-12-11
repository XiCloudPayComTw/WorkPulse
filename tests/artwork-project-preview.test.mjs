// 美工回歸測試：驗證資料規則、操作流程及展示與正式發布隔離。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewData,dashboard} from '../artwork-preview/data.js';
import {addCase,addTemplate,applyCase,applyDrop,reorderAtSlot} from '../artwork-preview/projects.js';
import {taskProgress} from '../src/features/artwork/model.js';
// 模板快照與重複防護
test('template library supports 24 items, project snapshot and duplicate prevention',()=>{
 let d=createPreviewData(),p=d.projects[0];assert.equal(d.templates.length,24);assert.equal(p.tasks.length,8);
 d=addTemplate(d,{id:'new',title:'特別設計',category:'其他'});
 const next=applyDrop(d,{projectId:p.id,revision:p.revision,kind:'template',id:'new'},0,'custom');
 assert.equal(next.projects[0].tasks[0].title,'特別設計');assert.equal(p.tasks.length,8);
 assert.throws(()=>applyCase(next,p.id,next.projects[0].revision,{type:'template',id:'again',templateId:'new'}),/已加入/);
 assert.throws(()=>applyDrop(next,{projectId:p.id,revision:p.revision,kind:'task',id:p.tasks[0].id},1,'unused'),/已更新/);
});
// 原位放置及穩定識別碼
test('drop slots preserve task IDs and no-op leaves revision unchanged',()=>{
 const d=createPreviewData(),p=d.projects[0],id=p.tasks[0].id;
 assert.equal(applyDrop(d,{projectId:p.id,revision:p.revision,kind:'task',id},1,'unused'),d);
 assert.equal(reorderAtSlot(p.tasks,id,p.tasks.length).at(-1),id);
 assert.throws(()=>reorderAtSlot(p.tasks,id,99),/位置/);
 const n=applyDrop(d,{projectId:p.id,revision:p.revision,kind:'task',id},p.tasks.length,'unused');
 assert.equal(n.projects[0].tasks.at(-1).id,id);assert.equal(n.projects[0].revision,p.revision+1);
});
// 新增案件、完成及移除不得影響庫存
test('case creation, completion and removal update progress without inventory side effects',()=>{
 let d=createPreviewData(true);
 d=addCase(d,{id:'p',storeId:'s',title:'新案',date:'2026-12-10',newStoreName:'新店'});
 assert.equal(taskProgress(d.projects[0]).percent,null);
 d=applyCase(d,'p',0,{type:'add',id:'a',title:'海報'});
 d=applyCase(d,'p',1,{type:'complete',id:'a',done:true});
 assert.equal(taskProgress(d.projects[0]).percent,100);
 assert.equal(dashboard(d,{month:'2026-12',unit:'張'}).active,0);
 d=applyCase(d,'p',2,{type:'remove',id:'a'});assert.equal(taskProgress(d.projects[0]).percent,null);assert.equal(d.entries.length,0);
 assert.throws(()=>addCase(d,{id:'p2',storeId:'s2',title:'新案',date:'2026-12-10',newStoreName:'新店'}),/同名/);
});
