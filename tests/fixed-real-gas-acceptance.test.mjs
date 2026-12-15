import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptanceChecks,emptyAcceptanceRecord,summarizeAcceptanceRecord} from '../candidates/migration/fixed-real-gas-acceptance.mjs';
test('real GAS report defaults to not-run and never grants production permission',()=>{
 const sha='a'.repeat(40),r=emptyAcceptanceRecord(sha),empty=summarizeAcceptanceRecord(r,sha);
 assert.equal(empty.counts['not-run'],acceptanceChecks.length);assert.equal(empty.allReportedPass,false);
 r.checks.forEach(c=>c.status='pass');const all=summarizeAcceptanceRecord(r,sha);assert.equal(all.allReportedPass,true);assert.equal(all.productionApproved,false);
 assert.throws(()=>summarizeAcceptanceRecord(r,'b'.repeat(40)),/envelope/);
 r.checks[1].id=r.checks[0].id;assert.throws(()=>summarizeAcceptanceRecord(r,sha),/item/);
});
