import test from 'node:test';
import assert from 'node:assert/strict';
import {createIsolatedSetup} from '../candidates/migration/create-isolated-setup.mjs';
const common=prefix=>({[prefix+'OWNER']:'<OWNER_GOOGLE_EMAIL>',[prefix+'NAMESPACE']:'<UNIQUE_COMPANY_NAMESPACE_32_HEX>',[prefix+'ACCESS_CODE']:'<NEW_ISOLATED_ACCESS_CODE>',[prefix+'SIGNING_KEY']:'<NEW_ISOLATED_SIGNING_KEY>'});
const input={owner:'owner@example.test',month:'2026-12',bookIds:{journal:'book-journal',attendance:'book-attendance',artwork:'book-artwork',dispatch:'book-dispatch'},templates:{jie:{...common('WP_FIXED_LAB_'),WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'false',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'false',WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES:'false',WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'false',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:'<JOURNAL_NAMESPACE_32_HEX>'},dian:{...common('WP_FIXED_DIAN_LAB_'),WP_FIXED_DIAN_LAB_DISPATCH_WRITES:'false'}},books:{journal:{LabGuard:[['workpulse:jie:journal:fixed-role:v1:<JOURNAL_NAMESPACE_32_HEX>:2026-12']]}}};
test('fresh setup matches marker and property and keeps companies independent',()=>{
 const before=JSON.stringify(input),r=createIsolatedSetup(input),j=r.properties.jie,d=r.properties.dian;
 assert.notEqual(j.WP_FIXED_LAB_ACCESS_CODE,d.WP_FIXED_DIAN_LAB_ACCESS_CODE);
 assert.notEqual(j.WP_FIXED_LAB_SIGNING_KEY,d.WP_FIXED_DIAN_LAB_SIGNING_KEY);
 assert.match(j.WP_FIXED_LAB_NAMESPACE,/^[a-f0-9]{32}$/);
 assert.ok(r.workbooks.journal.LabGuard[0][0].includes(j.WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE));
 assert.equal(JSON.stringify(input),before);
 assert.throws(()=>createIsolatedSetup({...input,bookIds:{...input.bookIds,dispatch:input.bookIds.journal}}),/setup-input/);
});
