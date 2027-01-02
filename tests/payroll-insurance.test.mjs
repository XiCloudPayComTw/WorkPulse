import test from 'node:test';
import assert from 'node:assert/strict';
import {payrollInsuranceRules,payrollInsuranceFormulas,payrollGradeCandidatesFormula,payrollMonthlyBaseReferenceFormula} from '../src/features/payroll/excel/formulas.js';
test('official insurance schedule boundaries and unsupported periods',()=>{
 const a=payrollInsuranceRules('2026-12-01','2026-12-31'),b=payrollInsuranceRules('2027-01-01','2027-01-31');
 assert.equal(a.labor.length,11);assert.equal(a.health.length,58);assert.equal(a.labor[0],29500);assert.equal(a.health.at(-1),313000);
 assert.equal(b.labor.length,10);assert.equal(b.labor[0],30900);assert.equal(b.health.length,57);assert.equal(b.health[0],30900);assert.equal(b.health.at(-1),313000);assert.deepEqual(b.employment.slice(-2),[48200,50600]);assert.equal(b.minimumMonthly,30900);assert.equal(b.minimumHourly,205);
 assert.equal(b.laborRate,0.12);assert.ok(!b.labor.includes(30300));
 assert.match(payrollInsuranceFormulas('2027-01-01','2027-01-31').labor,/ROUND\(B25\*0\.12\*0\.2,0\)/);
 assert.match(payrollInsuranceFormulas('2027-01-01','2027-01-31').health,/ROUND\(B26\*0\.0517\*0\.3,0\)/);
 assert.match(payrollInsuranceFormulas('2027-01-01','2027-01-31').employment,/ROUND\(B22\*0\.01\*0\.2,0\)/);
 for(const [start,end] of [['2025-12-01','2025-12-31'],['2028-02-01','2028-02-29'],['2026-12-15','2026-12-31'],['2026-12-01','2027-01-31'],['2026-02-01','2026-02-29']]){
  assert.equal(payrollInsuranceRules(start,end),null);
  assert.deepEqual(payrollInsuranceFormulas(start,end),{labor:'""',employment:'""',health:'""',suggested:'""'});
 }
 const f=payrollInsuranceFormulas('2026-02-01','2026-02-28');
 assert.match(f.suggested,/LOOKUP\(B28,\{1,29501,30301/);
 assert.match(f.labor,/B24="一般全月已核對"/);
 assert.match(f.health,/B26=313000/);
 assert.equal(Math.round(29500*0.115*0.2),679);assert.equal(Math.round(29500*0.01*0.2),59);
 assert.equal(Math.round(29500*0.0517*0.3)*3,1374);
});

test('adjacent grade formulas clamp five positions to the list and never reuse unsupported health tables',()=>{
 const rules=payrollInsuranceRules('2026-12-01','2026-12-31');
 const formula=payrollGradeCandidatesFormula(rules.labor,'A');
 assert.match(formula,/MAX\(1,MIN\(7,MATCH\(B28/);
 assert.equal((formula.match(/INDEX\(/g)||[]).length,5);
 assert.match(formula,/\+4\)/);
 assert.match(formula,/B24="一般全月已核對"/);
 assert.equal(payrollGradeCandidatesFormula(null,'B'),'""');
 assert.equal(payrollMonthlyBaseReferenceFormula('2026-02-01','2026-02-28').includes('B5="月薪制"'),true);
 assert.equal(payrollMonthlyBaseReferenceFormula('2026-02-01','2026-02-27'),'""');
 assert.equal(payrollMonthlyBaseReferenceFormula('2026-12-01','2027-01-31'),'""');
});
