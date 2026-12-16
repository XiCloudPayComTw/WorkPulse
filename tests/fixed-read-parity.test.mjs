import test from 'node:test';
import assert from 'node:assert/strict';
import {compareFixedReadParity} from '../candidates/migration/fixed-read-parity.mjs';
const a={id:'j1',date:'2026-12-01',employeeId:'a',revision:1,updatedAt:'2026-12-01T01:00:00Z',note:'private-note',tomorrow:'',tasks:[{id:'t1',project:'P',category:'其他',title:'T',description:'',result:'',status:'done',hours:2}]};
const input={module:'journal',month:'2026-12',legacy:[a],candidate:[structuredClone(a)]};
test('content parity checks exact current rows, not only aggregate hours',()=>{
 const equal=compareFixedReadParity(input);assert.equal(equal.passed,true);assert.equal(equal.legacyDigest,equal.candidateDigest);
 const changed=compareFixedReadParity({...input,candidate:[{...a,note:'altered'}]});assert.equal(changed.changed,1);assert.equal(changed.passed,false);assert.ok(!JSON.stringify(changed).includes('private-note'));
 assert.equal(compareFixedReadParity({...input,candidate:[]}).missing,1);
 assert.throws(()=>compareFixedReadParity({...input,candidate:[a,a]}),/duplicate/);
});
test('attendance parity refuses salary, recomputes work/overtime and detects changes',()=>{
 const r={id:'a1',employeeId:'a',date:'2026-12-01',revision:1,updatedAt:'',dayType:'workday',startTime:'09:00',endTime:'18:00',breakMinutes:60,workedMinutes:480,overtimeMinutes:0,leaveType:'none',leaveMinutes:0,notes:''};
 const p={module:'attendance',month:'2026-12',legacy:[r],candidate:[r]};assert.equal(compareFixedReadParity(p).passed,true);
 assert.throws(()=>compareFixedReadParity({...p,candidate:[{...r,monthlyWage:999}]}),/invalid/);
 assert.throws(()=>compareFixedReadParity({...p,candidate:[{...r,workedMinutes:999}]}),/derived/);
});
