// Independent journal RPC artifact. Never import production endpoints.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'vite';
import {resolve} from 'node:path';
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
const lab=await readFile('apps-script/journals/FixedRoleLab.gs','utf8'),report=await readFile('apps-script/journals/FixedReportCandidate.gs','utf8');
const reportBuild=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('src/features/reports/reports.js'),name:'WorkPulseFixedReport',formats:['iife']}}});
const reportChunks=(Array.isArray(reportBuild)?reportBuild:[reportBuild]).flatMap(r=>r.output||[]);
assert.equal(reportChunks.length,1);assert.equal(reportChunks[0].type,'chunk');assert.equal(reportChunks[0].imports.length,0);assert.equal(reportChunks[0].dynamicImports.length,0);
const uiBuild=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/journals/fixed-journal-ui.mjs'),name:'WorkPulseFixedJournal',formats:['iife']}}});
const chunks=(Array.isArray(uiBuild)?uiBuild:[uiBuild]).flatMap(r=>r.output||[]);assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);
const tag='<script type="module" src="./fixed-journal-ui.mjs"></script>',template=await readFile('candidates/journals/fixed-journal.html','utf8');assert.equal(template.split(tag).length,2);
const page=template.replace(tag,()=>'<script>'+chunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.doesNotMatch(page,/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module/);
const reportUI=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/reports/fixed-report-ui.mjs'),name:'WorkPulseFixedReportUI',formats:['iife']}}});
const reportUIChunks=(Array.isArray(reportUI)?reportUI:[reportUI]).flatMap(r=>r.output||[]);assert.equal(reportUIChunks.length,1);assert.equal(reportUIChunks[0].type,'chunk');assert.equal(reportUIChunks[0].imports.length,0);assert.equal(reportUIChunks[0].dynamicImports.length,0);
const reportTag='<script type="module" src="./fixed-report-ui.mjs"></script>',reportTemplate=await readFile('candidates/reports/fixed-report.html','utf8');assert.equal(reportTemplate.split(reportTag).length,2);
const reportPage=reportTemplate.replace(reportTag,()=>'<script>'+reportUIChunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.doesNotMatch(reportPage,/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module/);
let baseCode=await readFile(base+'Code.gs','utf8');assert.equal(baseCode.split('function doGet(e){').length,2);baseCode=baseCode.replace('function doGet(e){','function wpFixedJournalBasePage_(e){');
const range=await readFile('candidates/permissions/FixedRangeResource.gs','utf8');
const audit=await readFile('candidates/permissions/FixedAuditCandidate.gs','utf8');
const auditBuild=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/permissions/fixed-audit-ui.mjs'),name:'WorkPulseFixedAuditUI',formats:['iife']}}});
const auditChunks=(Array.isArray(auditBuild)?auditBuild:[auditBuild]).flatMap(x=>x.output||[]);assert.equal(auditChunks.length,1);assert.equal(auditChunks[0].type,'chunk');assert.equal(auditChunks[0].imports.length,0);
const auditTemplate=await readFile('candidates/permissions/fixed-audit.html','utf8'),auditTag='<script type="module" src="./fixed-audit-ui.mjs"></script>';assert.equal(auditTemplate.split(auditTag).length,2);
const auditPage=auditTemplate.replace('WP_FIXED_AUDIT_MODULE','journal').replace(auditTag,()=>'<script>'+auditChunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');

const code='var WP_FIXED_AUDIT_HTML='+JSON.stringify(auditPage)+';\nvar WP_FIXED_REPORT_HTML='+JSON.stringify(reportPage)+';\nvar WP_FIXED_JOURNAL_HTML='+JSON.stringify(page)+';\n'+baseCode+'\n'+helpers+'\n'+gate+'\n'+writer+'\n'+range+'\n'+audit+'\n'+lab+'\n'+reportChunks[0].code+'\n'+report;
const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
assert.equal(new Set(names).size,names.length);
assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),['doGet','wpFixedLabApprove','wpFixedLabCheck','wpFixedLabJournalAudit','wpFixedLabJournalRead','wpFixedLabJournalSave','wpFixedLabJournalStatus','wpFixedLabPair','wpFixedLabRead','wpFixedLabReportRead','wpFixedLabReportStatus','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock']);
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wpShared(?:SaveJournal|LoadMonth|Bootstrap|QueryReport)\(/);
const ctx=vm.createContext({});vm.runInContext(code,ctx);assert.equal(typeof ctx.wpFixedLabJournalSave,'function');
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',dependencies:{enabledAdvancedServices:[{userSymbol:'Sheets',serviceId:'sheets',version:'v4'}]},oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']};
await mkdir(out,{recursive:true});
await Promise.all([writeFile(out+'Code.gs',code),writeFile(out+'Index.html',await readFile(base+'Index.html','utf8')),writeFile(out+'appsscript.json',JSON.stringify(manifest,null,2)+'\n')]);
console.log('Fixed-person journal RPC isolation artifact; not deployed');
