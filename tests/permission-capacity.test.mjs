import test from 'node:test';
import assert from 'node:assert/strict';
import {syntheticDirectory,measureCapacity} from '../scripts/performance/permission-capacity.mjs';
import {createInitialPermissionState,encodePermissionState} from '../candidates/permissions/store.mjs';
test('合成名冊使用兩公司、無真實個資，長識別碼及多角色占用更多空間',()=>{
 const a=syntheticDirectory(20,'compact'),b=syntheticDirectory(20,'expanded');
 assert.equal(a.accounts.length,20);assert.equal(a.memberships.filter(m=>m.companyId==='jie').length,10);
 assert.ok(a.accounts.every(x=>x.email.endsWith('@example.test')));
 assert.ok(encodePermissionState(createInitialPermissionState(b)).length>encodePermissionState(createInitialPermissionState(a)).length);
 assert.throws(()=>syntheticDirectory(501,'compact'),/scenario-invalid/);
});
test('容量先於稽核筆數耗盡，未提交內容不覆寫且舊請求可核對',()=>{
 const result=measureCapacity(5,'compact',4000);
 assert.equal(result.stop,'snapshot-capacity');assert.equal(result.rejectionReason,'snapshot-capacity');assert.ok(result.accepted>0);assert.ok(result.finalChars<=4000);assert.ok(result.rejectedChars>4000);assert.ok(result.warningAt<=result.accepted);assert.ok(result.replayVerified);
});
test('初始名冊已超容量時不執行寫入',()=>{
 const result=measureCapacity(100,'expanded',1000);
 assert.equal(result.stop,'initial-over-capacity');assert.equal(result.accepted,0);assert.ok(result.initialChars>1000);assert.equal(result.finalChars,result.initialChars);assert.equal(result.replayVerified,false);
});
