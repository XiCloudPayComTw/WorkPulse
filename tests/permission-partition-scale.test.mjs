import test from 'node:test';
import assert from 'node:assert/strict';
import {syntheticHistory,measurePartitionScale} from '../scripts/performance/permission-partition-scale.mjs';
import {encodePermissionState,MAX_AUDIT_LIMIT} from '../candidates/permissions/store.mjs';
test('合成歷史保留完整連續版本與成員啟停關係',()=>{
 const s=syntheticHistory(5,'expanded',21);
 assert.equal(s.audit.length,21);assert.equal(s.revision,21);
 assert.equal(s.audit[5].before.active,s.audit[0].after.active);
 assert.equal(s.directory.memberships[0].active,s.audit[20].after.active);
 assert.ok(encodePermissionState(s,MAX_AUDIT_LIMIT));
 assert.throws(()=>syntheticHistory(5,'expanded',5001),/revision-invalid/);
});
test('分區與保存往返、容量及重複完整前綴的實際文字大小',()=>{
 const {rows}=measurePartitionScale(5,'expanded',[0,10,20],4000);
 for(const r of rows){assert.ok(r.snapshot.ok);assert.ok(r.archive.ok);assert.ok(r.snapshot.largestChars<=4000);assert.ok(r.archive.largestChars<=4000);}
 assert.equal(rows[2].cumulativePrefixArchiveBytes,rows.reduce((n,r)=>n+r.archive.utf8Bytes,0));
 assert.equal(rows[2].duplicatePrefixBytes,rows[0].archive.utf8Bytes+rows[1].archive.utf8Bytes);
 assert.ok(rows[2].duplicatePrefixBytes>0);
 assert.ok(rows[2].snapshotChars>rows[0].snapshotChars);
});
test('容量不足明確回報，不將失敗保存計入累計成功容量',()=>{
 const {rows}=measurePartitionScale(5,'expanded',[0,1],256);
 assert.equal(rows[0].snapshot.reason,'partition-capacity');
 assert.equal(rows[1].archive.reason,'archive-capacity');
 assert.equal(rows[1].cumulativePrefixArchiveBytes,null);
 assert.equal(rows[1].duplicatePrefixBytes,null);
 assert.throws(()=>measurePartitionScale(5,'expanded',[1,1]),/checkpoints-invalid/);
});
