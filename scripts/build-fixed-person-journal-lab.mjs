// Independent journal RPC artifact. Never import production endpoints.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const base='artifacts/fixed-person-role-lab/',out='artifacts/fixed-person-journal-lab/';
const core=await readFile('apps-script/shared/Core.gs','utf8'),simple=await readFile('apps-script/journals/Simple.gs','utf8');
function slice(s,start,end){
 assert.equal(s.split(start).length,2);assert.equal(s.split(end).length,2);
 const a=s.indexOf(start),b=s.indexOf(end,a);assert.ok(b>a);return s.slice(a,b);
}
const helpers=slice(core,'var WP_HEADERS=','function wpUnified_(')+
 slice(core,'function wpSheet_(','function wpOwnerAssert_(').replace('function wpSheet_(','function wpFixedJournalLabSheet_(').replace('function wpRows_(','function wpFixedJournalLabRows_(')+
 slice(simple,'function wsDeleted_(','function wpSharedBootstrap(')+slice(simple,'function wsValidated_(','function wpSharedSaveJournal(');
let gate=await readFile('apps-script/journals/FixedRoleCandidate.gs','utf8');
// The same underlying scope also binds the isolated month resource; a new workbook never adopts old pending requests.
const scopeAnchor='site.sheetId,actor]';assert.equal(gate.split(scopeAnchor).length,2);
gate=gate.replace(scopeAnchor,'site.sheetId,wpFixedJournalLabResource_(),actor]');
let writer=await readFile('apps-script/journals/FixedRoleWriterCandidate.gs','utf8');
const validateAnchor=" var names=book.getSheets().map(function(s){return s.getName();}).sort();";
assert.equal(writer.split(validateAnchor).length,2);
writer=writer.replace(validateAnchor,' return wpFixedJournalValidateBook_(book,month,ns);\n}\nfunction wpFixedJournalValidateBook_(book,month,ns){\n'+validateAnchor);
const lab=await readFile('apps-script/journals/FixedRoleLab.gs','utf8');
const code=await readFile(base+'Code.gs','utf8')+'\n'+helpers+'\n'+gate+'\n'+writer+'\n'+lab;
const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
assert.equal(new Set(names).size,names.length);
assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),['doGet','wpFixedLabApprove','wpFixedLabCheck','wpFixedLabJournalRead','wpFixedLabJournalSave','wpFixedLabJournalStatus','wpFixedLabPair','wpFixedLabRead','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock']);
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wpShared(?:SaveJournal|LoadMonth|Bootstrap|QueryReport)\(/);
const ctx=vm.createContext({});vm.runInContext(code,ctx);assert.equal(typeof ctx.wpFixedLabJournalSave,'function');
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',dependencies:{enabledAdvancedServices:[{userSymbol:'Sheets',serviceId:'sheets',version:'v4'}]},oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']};
await mkdir(out,{recursive:true});
await Promise.all([writeFile(out+'Code.gs',code),writeFile(out+'Index.html',await readFile(base+'Index.html','utf8')),writeFile(out+'appsscript.json',JSON.stringify(manifest,null,2)+'\n')]);
console.log('Fixed-person journal RPC isolation artifact; not deployed');
