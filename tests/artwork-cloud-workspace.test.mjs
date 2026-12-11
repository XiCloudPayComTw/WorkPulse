// 雲端工作區純模型：月份可跨年、來源快照不混入模擬人員或虛構種子。
import test from 'node:test';
import assert from 'node:assert/strict';
import {workspacePeriods,monthRange,dashboard} from '../artwork-preview/data.js';
import {emptyWorkspace,workspaceDisplayState} from '../artwork-preview/workspace-state.js';
import {demandAnalysis} from '../artwork-preview/demand.js';
test('隔離工作區月份跨年與閏年',()=>{
 const periods=workspacePeriods('2027-02');
 assert.deepEqual(periods,['2026-09','2026-10','2026-11','2026-12','2027-01','2027-02']);
 assert.equal(monthRange('2028-02').end,'2028-02-29');
 assert.throws(()=>workspacePeriods('2027-13'),/invalid/);
 const data={...emptyWorkspace(),periods};assert.equal(dashboard(data,{month:'2027-02',unit:'張'}).trends.length,6);
 assert.deepEqual(demandAnalysis(data,{month:'2027-02',unit:'張'}),[]);
});
test('隔離工作區空快照不注入展示資料',()=>{
 const data=workspaceDisplayState({state:emptyWorkspace()},'伺服器驗證帳號');
 assert.deepEqual(data.people,['伺服器驗證帳號']);assert.equal(data.stores.length,0);assert.equal(data.projects.length,0);assert.equal(data.entries.length,0);
});
