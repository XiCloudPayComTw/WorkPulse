// Independent attendance RPC artifact. Never import production endpoints.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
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
const code=baseCode+'\n'+helpers+'\n'+gate+'\n'+writer+'\n'+lab;
const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
assert.equal(new Set(names).size,names.length);
assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),['doGet','wpFixedLabApprove','wpFixedLabAttendanceRead','wpFixedLabAttendanceSave','wpFixedLabAttendanceStatus','wpFixedLabCheck','wpFixedLabPair','wpFixedLabRead','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock']);
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wp(?:Attendance(?:Load|Save|Range)|Owner\w+|SharedSaveJournal)\(/);
const ctx=vm.createContext({});vm.runInContext(code,ctx);assert.equal(typeof ctx.wpFixedLabAttendanceSave,'function');
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',dependencies:{enabledAdvancedServices:[{userSymbol:'Sheets',serviceId:'sheets',version:'v4'}]},oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']};
await mkdir(out,{recursive:true});
await Promise.all([writeFile(out+'Code.gs',code),writeFile(out+'Index.html',await readFile(base+'Index.html','utf8')),writeFile(out+'appsscript.json',JSON.stringify(manifest,null,2)+'\n')]);
console.log('Fixed-person attendance RPC isolation artifact; not deployed');
