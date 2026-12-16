import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({wpFixedDevicePerson_:v=>typeof v==='string'&&/^[A-Za-z0-9_-]+$/.test(v),wpDate_:v=>v});
vm.runInContext(readFileSync(new URL('../candidates/permissions/FixedAuditCandidate.gs',import.meta.url),'utf8'),ctx);
test('audit uses verified actor and separate target, exposes only safe metadata',()=>{
 const index=[{requestId:'request-0001',actor:'employee:manager',employeeId:'staff',date:'2026-12-01',attendanceId:'a',revision:2,digest:'not returned'}];
 const a={auditId:'event',requestId:'request-0001',actorEmail:'employee:manager',journalId:'a',revision:2,action:'attendance.updated',occurredAt:'2026-12-01T01:00:00Z'};
 const r=ctx.wpFixedAuditRows_([a],index,'attendance')[0];assert.equal(r.actor,'employee:manager');assert.equal(r.targetEmployeeId,'staff');assert.equal(r.outcome,'committed');assert.equal('digest' in r,false);
 assert.throws(()=>ctx.wpFixedAuditRows_([{...a,actorEmail:'employee:staff'}],index,'attendance'),/不一致/);
 assert.throws(()=>ctx.wpFixedAuditRows_([],index,'attendance'),/缺少/);assert.throws(()=>ctx.wpFixedAuditRows_([a,a],index,'attendance'),/不一致/);
});
