import test from 'node:test';
import assert from 'node:assert/strict';
import {validEmploymentDate,statutoryAnnualLeaveDays,annualLeaveReference,annualLeaveAdminLabel,ANNUAL_LEAVE_PAY_RULE,annualLeaveUsageReference} from '../src/features/attendance/annual-leave.js';
const confirmed={continuousFullTimeConfirmed:true};
const ref=(hire,date)=>annualLeaveReference(hire,date,confirmed);
test('statutory thresholds include separate six-month and first-year grants and 30-day cap',()=>{
 for(const [months,days] of [[0,0],[5,0],[6,3],[11,3],[12,7],[23,7],[24,10],[35,10],[36,14],[59,14],[60,15],[119,15],[120,16],[132,17],[276,29],[288,30],[480,30]])assert.equal(statutoryAnnualLeaveDays(months),days);
 for(const value of [-1,1.5,NaN,'12',null])assert.equal(statutoryAnnualLeaveDays(value),null);
});
test('anniversary periods are inclusive and do not add or erase the previous grant',()=>{
 const a=ref('2025-06-01','2025-11-30');assert.equal(a.days,0);assert.equal(a.nextGrantDate,'2025-12-01');
 const b=ref('2025-06-01','2025-12-01');assert.equal(b.days,3);assert.equal(b.periodStart,'2025-12-01');assert.equal(b.periodEnd,'2026-05-31');
 const c=ref('2025-06-01','2026-06-01');assert.equal(c.days,7);assert.equal(c.periodStart,'2026-06-01');assert.equal(c.periodEnd,'2027-05-31');assert.equal(c.usedDays,null);assert.equal(c.remainingDays,null);
 const d=ref('2024-12-15','2026-12-14');assert.equal(d.days,7);assert.equal(ref('2024-12-15','2026-12-15').days,10);
});
test('missing, invalid, future and unconfirmed employment do not return an entitlement or balance',()=>{
 for(const [hire,date,status] of [['','2026-12-08','unset'],['2026-02-30','2026-12-08','invalid'],['2027-01-01','2026-12-08','not-started'],['2025-01-01','invalid','invalid'],['2015-01-01','2016-12-31','review']]){
  const r=ref(hire,date);assert.equal(r.status,status);assert.equal(r.days,null);assert.equal(r.remainingDays,null);
 }
 assert.equal(annualLeaveReference('2024-01-01','2026-12-08').days,null);
});
test('calendar parsing is strict and ambiguous month-end/leap-day boundaries require review',()=>{
 for(const d of ['2024-02-29','2026-01-31'])assert.equal(validEmploymentDate(d),true);
 for(const d of ['2026-02-29','2026-04-31','2026-1-01','2026-01-00','2026-01-01T00:00:00Z',null])assert.equal(validEmploymentDate(d),false);
 assert.equal(ref('2026-08-31','2027-02-28').status,'review');
 assert.equal(ref('2024-02-29','2025-03-01').status,'review');
 assert.equal(ref('2024-01-31','2025-01-31').days,7);
 assert.equal(ref('2000-03-01','2026-12-08').days,30);
});

test('owner reference label never presents remaining days and annual leave is full pay',()=>{
 assert.match(annualLeaveAdminLabel({hireDate:'2024-06-01',continuousFullTimeConfirmed:true},'2026-12-08'),/本期法定 10 日（非餘額）/);
 assert.equal(annualLeaveAdminLabel({employmentProfileIssue:true},'2026-12-08'),'到職資料異常，待核對');
 assert.equal(ANNUAL_LEAVE_PAY_RULE.payMode,'full');assert.equal(ANNUAL_LEAVE_PAY_RULE.deduction,0);
});

test('observed usage is not a balance until completeness, 8-hour days and no carryover are confirmed',()=>{
 const grant=annualLeaveReference('2024-06-01','2026-12-08',{continuousFullTimeConfirmed:true});
 const usage={startDate:grant.periodStart,endDate:grant.asOf,recordedMinutes:600,missingMonths:[],issues:[]};
 const options={completeEightHourNoCarryoverConfirmed:true};
 assert.equal(annualLeaveUsageReference(grant,usage).remainingDays,null);
 assert.equal(annualLeaveUsageReference(grant,usage,options).remainingMinutes,4200);
 assert.equal(annualLeaveUsageReference(grant,{...usage,missingMonths:['2026-07']},options).remainingDays,null);
 assert.equal(annualLeaveUsageReference(grant,{...usage,issues:['重複']},options).remainingDays,null);
 assert.equal(annualLeaveUsageReference(grant,{...usage,recordedMinutes:4900},options).status,'over-grant');
 assert.equal(annualLeaveUsageReference(grant,{...usage,startDate:'2026-07-01'},options).recordedMinutes,null);
});
