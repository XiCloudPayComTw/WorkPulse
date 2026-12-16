import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {rangeMonths} from '../candidates/attendance/fixed-attendance-transport.mjs';
const c=vm.createContext({wpMonth_:s=>{if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))throw Error('month');return s;},wpDate_:s=>s});
vm.runInContext(readFileSync(new URL('../candidates/permissions/FixedRangeResource.gs',import.meta.url),'utf8'),c);
test('explicit cross-year range requires every distinct configured month',()=>{
 const books=c.wpFixedRangeResource_('2026-12','test-book-dec',JSON.stringify([{month:'2027-01',id:'test-book-jan'}]));
 assert.deepEqual(Array.from(c.wpFixedRangeMonths_(books,'2026-12-31','2027-01-02'),x=>x.month),['2026-12','2027-01']);
 assert.deepEqual(rangeMonths({month:'2026-12',rangeMonths:['2026-12','2027-01']},'2026-12-31','2027-01-02'),['2026-12','2027-01']);
 assert.throws(()=>c.wpFixedRangeMonths_(books,'2026-11-30','2027-01-01'),/缺少/);
 assert.equal(rangeMonths({month:'2026-12'},'2026-11-30','2026-12-01'),null);
 assert.throws(()=>c.wpFixedRangeResource_('2026-12','test-book-dec',JSON.stringify([{month:'2027-01',id:'test-book-dec'}])),/重複/);
});
