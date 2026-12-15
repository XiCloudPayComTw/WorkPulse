import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixedReportTransport} from '../candidates/reports/fixed-report-transport.mjs';
const token='v3.'+'a'.repeat(32)+'.'+'b'.repeat(43),scope='a'.repeat(64);
test('report transport accepts configured cross-year dates but refuses missing month and detailed response',async()=>{
 let ok,reply={count:0,hours:0,completed:0,pending:0,rate:0,days:0,byDay:[],byEmployee:[],byProject:[]},calls=0;
 const runner={withSuccessHandler(fn){ok=fn;return this;},withFailureHandler(){return this;},wpFixedLabReportStatus(){ok({companyId:'jie',mode:'isolated-report-lab',allowed:true,scope,month:'2026-12',rangeMonths:['2026-12','2027-01']});},wpFixedLabReportRead(t,s,startDate,endDate){calls++;ok({companyId:'jie',scope,month:'2026-12',startDate,endDate,report:reply});}};
 const t=createFixedReportTransport(runner,{readCredential:()=>token});await t.connect();
 assert.equal((await t.read('2026-12-31','2027-01-01')).count,0);
 await assert.rejects(t.read('2026-11-30','2027-01-01'),/缺少/);assert.equal(calls,1);
 reply={...reply,rows:[]};await assert.rejects(t.read('2026-12-31','2027-01-01'),/格式/);
});
