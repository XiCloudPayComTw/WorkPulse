// Independent attendance RPC artifact. Never import production endpoints.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'vite';
import {resolve} from 'node:path';
const base='artifacts/fixed-person-role-lab/',out='artifacts/fixed-person-attendance-lab/';
const core=await readFile('apps-script/shared/Core.gs','utf8'),attendance=await readFile('apps-script/attendance/Attendance.gs','utf8');
function slice(s,start,end){
 assert.equal(s.split(start).length,2);assert.equal(s.split(end).length,2);
 const a=s.indexOf(start),b=s.indexOf(end,a);assert.ok(b>a);return s.slice(a,b);
}
const helpers=slice(core,'var WP_HEADERS=','function wpUnified_(')+
 slice(core,'function wpSheet_(','function wpOwnerAssert_(').replace('function wpSheet_(','function wpFixedAttendanceLabSheet_(').replace('function wpRows_(','function wpFixedAttendanceLabRows_(')+
 slice(attendance,'var WP_ATTENDANCE_DAYS=','function wpAttendanceLoad(')+attendance.slice(attendance.indexOf('function wpAttScheduleKey_('));
assert.equal(attendance.split('function wpAttScheduleKey_(').length,2);
let gate=await readFile('apps-script/attendance/FixedRoleCandidate.gs','utf8');
const scopeAnchor='site.sheetId,actor]';assert.equal(gate.split(scopeAnchor).length,2);
gate=gate.replace(scopeAnchor,'site.sheetId,wpFixedAttendanceLabResource_(),actor]');
let writer=await readFile('apps-script/attendance/FixedRoleWriterCandidate.gs','utf8');
const validateAnchor=" var names=book.getSheets().map(function(s){return s.getName();}).sort();";
assert.equal(writer.split(validateAnchor).length,2);
writer=writer.replace(validateAnchor,' return wpFixedAttendanceValidateBook_(book,month,ns);\n}\nfunction wpFixedAttendanceValidateBook_(book,month,ns){\n'+validateAnchor);
let baseCode=await readFile(base+'Code.gs','utf8');
const controlAnchor='function wsBook_(){wpConfig_();return true;}';assert.equal(baseCode.split(controlAnchor).length,2);
baseCode=baseCode.replace(controlAnchor,'');
const lab=await readFile('apps-script/attendance/FixedRoleLab.gs','utf8');
const uiBuild=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/attendance/fixed-attendance-ui.mjs'),name:'WorkPulseFixedAttendance',formats:['iife']}}});
const chunks=(Array.isArray(uiBuild)?uiBuild:[uiBuild]).flatMap(r=>r.output||[]);assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);
const tag='<script type="module" src="./fixed-attendance-ui.mjs"></script>',template=await readFile('candidates/attendance/fixed-attendance.html','utf8');assert.equal(template.split(tag).length,2);
const page=template.replace(tag,()=>'<script>'+chunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.doesNotMatch(page,/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module/);
assert.equal(baseCode.split('function doGet(e){').length,2);baseCode=baseCode.replace('function doGet(e){','function wpFixedAttendanceBasePage_(e){');
const range=await readFile('candidates/permissions/FixedRangeResource.gs','utf8'),schedule=await readFile('apps-script/attendance/FixedScheduleCandidate.gs','utf8');
const audit=await readFile('candidates/permissions/FixedAuditCandidate.gs','utf8');
const auditBuild=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/permissions/fixed-audit-ui.mjs'),name:'WorkPulseFixedAuditUI',formats:['iife']}}});
const auditChunks=(Array.isArray(auditBuild)?auditBuild:[auditBuild]).flatMap(x=>x.output||[]);assert.equal(auditChunks.length,1);assert.equal(auditChunks[0].type,'chunk');assert.equal(auditChunks[0].imports.length,0);
const auditTemplate=await readFile('candidates/permissions/fixed-audit.html','utf8'),auditTag='<script type="module" src="./fixed-audit-ui.mjs"></script>';assert.equal(auditTemplate.split(auditTag).length,2);
const auditPage=auditTemplate.replace('WP_FIXED_AUDIT_MODULE','attendance').replace(auditTag,()=>'<script>'+auditChunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');

const code='var WP_FIXED_AUDIT_HTML='+JSON.stringify(auditPage)+';\nvar WP_FIXED_ATTENDANCE_HTML='+JSON.stringify(page)+';\n'+baseCode+'\n'+helpers+'\n'+gate+'\n'+writer+'\n'+range+'\n'+schedule+'\n'+audit+'\n'+lab;
const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
assert.equal(new Set(names).size,names.length);
assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),['doGet','wpFixedLabApprove','wpFixedLabAttendanceAudit','wpFixedLabAttendanceExport','wpFixedLabAttendanceRead','wpFixedLabAttendanceSave','wpFixedLabAttendanceScheduleSave','wpFixedLabAttendanceStatus','wpFixedLabCheck','wpFixedLabPair','wpFixedLabRead','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock']);
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wp(?:Attendance(?:Load|Save|Range)|Owner\w+|SharedSaveJournal)\(/);
const ctx=vm.createContext({});vm.runInContext(code,ctx);assert.equal(typeof ctx.wpFixedLabAttendanceSave,'function');
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',dependencies:{enabledAdvancedServices:[{userSymbol:'Sheets',serviceId:'sheets',version:'v4'}]},oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']};
await mkdir(out,{recursive:true});
await Promise.all([writeFile(out+'Code.gs',code),writeFile(out+'Index.html',await readFile(base+'Index.html','utf8')),writeFile(out+'appsscript.json',JSON.stringify(manifest,null,2)+'\n')]);
console.log('Fixed-person attendance RPC isolation artifact; not deployed');
