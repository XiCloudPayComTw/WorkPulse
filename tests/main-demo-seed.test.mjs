// 測試虛構資料不使用真實帳號、日誌與出勤日期有效、工時一致。
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDemoSeed} from '../demo-preview/seed.js';
import {validateState} from '../src/features/journals/data.js';
import {validateAttendanceDraft} from '../src/features/attendance/attendance.js';
test('模擬資料覆蓋多人、多月、各工作狀態，且不包含未來紀錄',()=>{
 const {store,attendance}=makeDemoSeed('2026-12-10');
 assert.equal(store.employees.length,3);assert.ok(store.journals.length>60);assert.ok(attendance.length>60);
 assert.equal(validateState(store).journals.length,store.journals.length);
 assert.ok(store.employees.every(e=>e.id.startsWith('sim-')));
 assert.ok(store.journals.every(j=>j.date<='2026-12-10'));
 assert.equal(new Set(store.journals.flatMap(j=>j.tasks.map(t=>t.status))).size,3);
 for(const row of attendance){const valid=validateAttendanceDraft(row);assert.equal(valid.workedMinutes,row.workedMinutes);assert.equal(valid.overtimeMinutes,row.overtimeMinutes);}
 assert.ok(attendance.some(r=>r.leaveMinutes>0));assert.ok(attendance.some(r=>r.overtimeMinutes>0));
});
