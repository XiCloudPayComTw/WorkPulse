import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspectMigrationCopy,inspectMigrationBytes} from '../candidates/migration/fixed-copy-preflight.mjs';
const month={module:'attendance',month:'2026-12',records:[],requests:[],audit:[],index:[]};
const envelope={version:1,kind:'workpulse-offline-copy',commit:'a'.repeat(40),months:[month]};
test('offline copy reports exact byte hash, counts only, without altering input',()=>{
 const bytes=Buffer.from(JSON.stringify(envelope)),r=inspectMigrationBytes(bytes);
 assert.equal(r.ready,true);assert.equal(r.copyDigest,createHash('sha256').update(bytes).digest('hex'));
 assert.equal(r.months[0].counts.records,0);assert.equal(JSON.stringify(envelope),bytes.toString());
 assert.throws(()=>inspectMigrationCopy({...envelope,months:[month,month]}),/duplicate/);
 assert.throws(()=>inspectMigrationBytes(Buffer.from([255,254])),/json/);
});
test('legacy request is a blocking issue, raw sensitive values never appear in report',()=>{
 const m={...month,records:[{attendanceId:'a',employeeId:'private-person',date:'2026-12-01',revision:1,requestId:'r',overtimePay:987654}],requests:[{requestId:'r',journalId:'a',revision:1}]};
 const r=inspectMigrationCopy({...envelope,months:[m]});assert.equal(r.ready,false);assert.ok(!/private-person|987654/.test(JSON.stringify(r)));
});
