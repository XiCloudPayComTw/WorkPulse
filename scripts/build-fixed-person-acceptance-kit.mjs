// WorkPulse isolated GAS acceptance kit. No Google API calls or deployment.
import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const out='artifacts/fixed-person-acceptance-kit',month='2026-12',commit=process.env.WP_CANDIDATE_SHA;
assert.match(commit||'',/^[a-f0-9]{40}$/);
const core=await readFile('apps-script/shared/Core.gs','utf8'),ctx=vm.createContext({});
const headers=core.match(/^var WP_HEADERS=\{[\s\S]*?^\};/m);
assert.ok(headers);vm.runInContext(headers[0],ctx);
const index=async(path,name)=>{const s=await readFile(path,'utf8'),r=s.match(new RegExp('^var '+name+'=\\[[^\\n]+\\];','m'));assert.ok(r);const c=vm.createContext({});vm.runInContext(r[0],c);return Array.from(c[name]);};
const jIndex=await index('apps-script/journals/FixedRoleWriterCandidate.gs','WP_FIXED_JOURNAL_INDEX_HEADERS_'),aIndex=await index('apps-script/attendance/FixedRoleWriterCandidate.gs','WP_FIXED_ATTENDANCE_INDEX_HEADERS_'),dIndex=await index('candidates/dispatch/FixedDianSheetStorage.gs','WP_DIAN_BRIEF_HEADERS_');
const markers={journal:'<JOURNAL_NAMESPACE_32_HEX>',attendance:'<ATTENDANCE_NAMESPACE_32_HEX>',artwork:'<ARTWORK_NAMESPACE_32_HEX>',dispatch:'<DISPATCH_NAMESPACE_32_HEX>'};
const books={
 'jie-journal':{LabGuard:[['workpulse:jie:journal:fixed-role:v1:'+markers.journal+':'+month]],Journals:[ctx.WP_HEADERS.Journals],Tasks:[ctx.WP_HEADERS.Tasks],Requests:[ctx.WP_HEADERS.Requests],Audit:[ctx.WP_HEADERS.Audit],FixedJournalRequests:[jIndex]},
 'jie-attendance':{LabGuard:[['workpulse:jie:attendance:fixed-role:v1:'+markers.attendance+':'+month]],Attendance:[ctx.WP_HEADERS.Attendance],Requests:[ctx.WP_HEADERS.Requests],Audit:[ctx.WP_HEADERS.Audit],FixedAttendanceRequests:[aIndex]},
 'jie-artwork':{LabGuard:[['workpulse:jie:artwork:fixed-role:v1:'+markers.artwork]],ArtworkEvents:[['workpulse:jie:artwork:events:v1']]},
 'dian-dispatch':{LabGuard:[['workpulse:dian:dispatch:fixed-role:v1:'+markers.dispatch+':'+month]],BriefDocuments:[dIndex]}
};
const common=prefix=>({
 [prefix+'ENABLED']:'true',[prefix+'OWNER']:'<OWNER_GOOGLE_EMAIL>',[prefix+'NAMESPACE']:'<UNIQUE_COMPANY_NAMESPACE_32_HEX>',
 [prefix+'ACCESS_MODE']:'shared-code',[prefix+'ACCESS_CODE']:'<NEW_ISOLATED_ACCESS_CODE>',[prefix+'SIGNING_KEY']:'<NEW_ISOLATED_SIGNING_KEY>',
 [prefix+'ROSTER']:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:true}])
});
const jie={...common('WP_FIXED_LAB_'),WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',
 WP_FIXED_LAB_JOURNAL_ENABLED:'true',WP_FIXED_LAB_JOURNAL_BOOK:'<NEW_JOURNAL_BOOK_ID>',WP_FIXED_LAB_JOURNAL_MONTH:month,WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'false',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:markers.journal,
 WP_FIXED_LAB_ATTENDANCE_ENABLED:'true',WP_FIXED_LAB_ATTENDANCE_BOOK:'<NEW_ATTENDANCE_BOOK_ID>',WP_FIXED_LAB_ATTENDANCE_MONTH:month,WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'false',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE:markers.attendance,WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES:'false',
 WP_FIXED_LAB_ARTWORK_ENABLED:'true',WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:'<NEW_ARTWORK_BOOK_ID>',WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:markers.artwork,WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'false',WP_FIXED_LAB_DIAN_PORTAL_URL:''};
const dian={...common('WP_FIXED_DIAN_LAB_'),WORKPULSE_DIAN_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_DIAN_LAB_DISPATCH_ENABLED:'true',WP_FIXED_DIAN_LAB_DISPATCH_MONTH:month,WP_FIXED_DIAN_LAB_DISPATCH_WRITES:'false',WP_FIXED_DIAN_LAB_DISPATCH_STORAGE:'sheet',WP_FIXED_DIAN_LAB_DISPATCH_BOOK:'<NEW_DISPATCH_BOOK_ID>',WP_FIXED_DIAN_LAB_DISPATCH_NAMESPACE:markers.dispatch,WP_FIXED_DIAN_LAB_JIE_PORTAL_URL:''};
await mkdir(out,{recursive:true});
const hashes={};
async function put(path,bytes){await writeFile(out+'/'+path,bytes);hashes[path]=createHash('sha256').update(bytes).digest('hex');}
for(const [company,source,properties] of [['jie','fixed-person-jie-portal-lab',jie],['dian','fixed-person-dian-role-lab',dian]]){
 await mkdir(out+'/'+company,{recursive:true});
 for(const name of ['Code.gs','Index.html','appsscript.json'])await put(company+'/'+name,await readFile('artifacts/'+source+'/'+name));
 await put(company+'/script-properties.template.json',JSON.stringify(properties,null,2)+'\n');
}
await mkdir(out+'/workbooks',{recursive:true});
for(const [name,tabs] of Object.entries(books))await put('workbooks/'+name+'.json',JSON.stringify(tabs,null,2)+'\n');
await put('實機驗收說明.md',await readFile('docs/FIXED_PERSON_ACCEPTANCE_KIT.md'));
await writeFile(out+'/manifest.json',JSON.stringify({version:1,kind:'isolated-acceptance-kit',candidateCommit:commit,month,production:false,files:hashes},null,2)+'\n');
console.log('Isolated acceptance kit prepared; no credentials, remote writes or deployment');
