// 六頁同步模型：完整模擬種子、同一事件建立案件與店家、跨頁使用確認快照。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewData,dashboard} from '../artwork-preview/data.js';
import {workspaceSeed,createWorkspaceSession,displayState,SIM_ACTOR} from '../artwork-preview/workspace-sync.js';
import {replayArtworkEvents} from '../src/features/artwork/service.js';
import {replayInventory} from '../src/features/artwork/inventory.js';
import {movementCommand} from '../artwork-preview/stock.js';
const context={month:'2026-12',unit:'張'};
const stock=v=>replayInventory(v.confirmed.state).stock.get('p0');
// 完整種子經真實事件重播，原有六頁數值及任務版本保持一致。
test('完整模擬事件重播與原展示數據一致',()=>{
 const seed=workspaceSeed(),r=replayArtworkEvents(seed),original=createPreviewData(),display=displayState({state:r.state});
 const a=dashboard(original,context),b=dashboard(display,context);
 for(const k of ['printed','issued','stock','active'])assert.equal(a[k],b[k]);
 assert.deepEqual(display.projects.map(p=>[p.revision,p.tasks,p.previewOwner]),original.projects.map(p=>[p.revision,p.tasks,p.previewOwner]));
 assert.deepEqual(display.entries.map(e=>e.operator),original.entries.map(e=>e.operator));
 assert.ok(seed.length<1000);assert.equal(workspaceSeed(true).length,0);
});
// 新店家及案件原子事件：非法日期不留下店家，成功只追加一次。
test('新店家與案件一起提交或一起拒絕',async()=>{
 const s=createWorkspaceSession({empty:true}),c=s.client;await c.refresh();
 const command={type:'project.add',id:'case',storeId:'new-store',newStoreName:'示範新店',title:'案件',date:'2026-12-10',dueDate:'2026-12-01'};
 const bad=await c.submit(command);assert.equal(bad.status,'rejected');assert.equal(s.eventCount(),0);assert.equal(bad.confirmed.state.stores.length,0);
 await c.refresh();const good=await c.submit({...command,dueDate:null});assert.equal(s.eventCount(),1);assert.equal(good.confirmed.state.stores.length,1);assert.equal(good.confirmed.state.projects[0].createdBy,SIM_ACTOR);
});
// 庫存表單不傳登記人或單位；服務回傳確認身分，回應遺失不重複扣除。
test('庫存同步以伺服器身分及原請求確認',async()=>{
 const s=createWorkspaceSession(),c=s.client;await c.refresh();const before=stock(c.view()),n=s.eventCount();
 const command=movementCommand(displayState(c.view().confirmed),{id:'move-test',operator:SIM_ACTOR,kind:'issue',productId:'p0',storeId:'store-0',date:'2026-12-10',quantity:'2'},context);
 assert.equal('operator' in command,false);assert.equal('unit' in command,false);
 s.fault('lost');const pending=await c.submit(command);assert.equal(pending.status,'uncertain');assert.equal(stock(pending),before);assert.equal(s.eventCount(),n+1);
 const done=await c.retry();assert.equal(stock(done),before-2);assert.equal(s.eventCount(),n+1);assert.equal(done.confirmed.state.entries.at(-1).operator,SIM_ACTOR);
});
