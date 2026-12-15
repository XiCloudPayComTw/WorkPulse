// Combine built labs without merging their resource helpers or production RPCs.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'vite';
import {resolve} from 'node:path';
const dir='artifacts/fixed-person-role-lab/',out='artifacts/fixed-person-jie-portal-lab/';
const base=await readFile(dir+'Code.gs','utf8');
function once(s,a,b){assert.equal(s.split(a).length,2,a);return s.replace(a,()=>b);}
const specs=[
 {id:'Journal',basePage:'wpFixedJournalBasePage_',rpc:['wpFixedLabJournalAudit','wpFixedLabJournalRead','wpFixedLabJournalSave','wpFixedLabJournalStatus','wpFixedLabReportRead','wpFixedLabReportStatus']},
 {id:'Attendance',basePage:'wpFixedAttendanceBasePage_',rpc:['wpFixedLabAttendanceAudit','wpFixedLabAttendanceExport','wpFixedLabAttendanceRead','wpFixedLabAttendanceSave','wpFixedLabAttendanceScheduleSave','wpFixedLabAttendanceStatus']},
 {id:'Artwork',basePage:'wpFixedLabBasePage_',rpc:['wpFixedLabArtworkExecute','wpFixedLabArtworkRead','wpFixedLabArtworkStatus']}
];
let code=once(base,'function doGet(e){','function wpFixedPortalBasePage_(e){'),all=[];
for(const spec of specs){
 const name=spec.id.toLowerCase(),source=await readFile('artifacts/fixed-person-'+name+'-lab/Code.gs','utf8');
 let part=once(base,'function doGet(e){','function '+spec.basePage+'(e){');
 if(name==='attendance')part=once(part,'function wsBook_(){wpConfig_();return true;}','');
 assert.equal(source.split(part).length,2,'exact common lab base '+name);
 const [prefix,suffix]=source.split(part);
 // JSON-encoded HTML declarations precede the common base. Everything else stays
 // inside a module-local closure, including wpRows_/wpSheet_/wpMonthFile_.
 assert.match(prefix,/^var WP_FIXED_/);
 assert.ok(suffix.trim().length>0);
 const local=prefix+once(suffix,'function doGet(e){','function page_(e){')+'\nfunction '+spec.basePage+'(e){return wpFixedPortalBasePage_(e);}\n';
 const adapters={
  Journal:'function resource_(){return wpFixedJournalLabResource_().books;}\nfunction inspect_(){var books=resource_(),control=wsBook_();books.forEach(function(x){wpMonthFile_(control,x.month,false);});return books.length;}',
  Attendance:'function resource_(){return wpFixedAttendanceLabResource_().books;}\nfunction inspect_(){var books=resource_(),control=wsBook_();books.forEach(function(x){wpMonthFile_(control,x.month,false);});wpFixedScheduleState_();return books.length;}',
  Artwork:'function resource_(){return [{id:wpFixedArtworkConfig_("jie",null).id}];}\nfunction inspect_(){wpFixedArtworkLabAssert_();var c=wpFixedArtworkConfig_("jie",null);wpFixedArtworkResource_(c);return 1;}'
 };
 const names=[...local.matchAll(/^function\s+(\w+)\s*\(/gm)].map(x=>x[1]);
 assert.equal(names.length,new Set(names).size);
 assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),spec.rpc.slice().sort());
 code+='\nvar WP_FIXED_PORTAL_'+spec.id+'_= (function(){\n'+local+'\n'+adapters[spec.id]+'\nreturn Object.freeze({page:page_,resource:resource_,inspect:inspect_,'+spec.rpc.map(n=>n+':'+n).join(',')+'});\n})();\n';
 // Modules retain their own actual gateways; only exact allowlisted public RPCs are forwarded.
 for(const rpc of spec.rpc){all.push(rpc);code+='function '+rpc+'(){return WP_FIXED_PORTAL_'+spec.id+'_.'+rpc+'.apply(null,arguments);}\n';}
}
const bundle=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/portal/fixed-jie-portal-ui.mjs'),name:'WorkPulseJiePortal',formats:['iife']}}});
const chunks=(Array.isArray(bundle)?bundle:[bundle]).flatMap(x=>x.output||[]);assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);
const html=await readFile('candidates/portal/fixed-jie-portal.html','utf8'),tag='<script type="module" src="./fixed-jie-portal-ui.mjs"></script>';assert.equal(html.split(tag).length,2);
const page=html.replace(tag,()=>'<script>'+chunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');
code+='\nvar WP_FIXED_PORTAL_HTML_='+JSON.stringify(page)+';\n'+await readFile('candidates/portal/FixedJiePortalLab.gs','utf8');
// The combined owner console read is also read-only; keep its existing lock and recheck.
code=once(code,'function wpFixedLabRead(){return wpFixedRoleConsoleRead_();}',`function wpFixedLabRead(){var perf=wpFixedPortalPerf_('console-read');try{var r=wpFixedPortalSnapshotRead_(function(){return wpFixedRoleConsoleRead_();});perf.mark('console-snapshot');perf.result(r.ok?'confirmed':'unconfirmed');return r;}catch(e){return {ok:false,reason:'owner-or-store-required'};}finally{perf.finish();}}`);
// Keep all mutation paths live. Only explicit read operations use a temporary snapshot.
code=code.replaceAll('PropertiesService.getScriptProperties()','wpFixedPortalProperties_()')
 .replaceAll('Session.getActiveUser().getEmail()','wpFixedPortalActiveEmail_()')
 .replaceAll('Session.getEffectiveUser().getEmail()','wpFixedPortalEffectiveEmail_()');
code+='\n'+await readFile('candidates/portal/FixedPortalReadSnapshot.gs','utf8');
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wpSharedSaveJournal\(/);
const ctx=vm.createContext({});vm.runInContext(code,ctx);
const basePublic=['doGet','wpFixedLabApprove','wpFixedLabCheck','wpFixedLabPair','wpFixedLabRead','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock'];
assert.deepEqual(Object.keys(ctx).filter(n=>typeof ctx[n]==='function'&&!n.endsWith('_')).sort(),[...basePublic,...all,'wpFixedLabPortalReadiness','wpFixedLabPortalStatus'].sort());
const manifest=await readFile('artifacts/fixed-person-attendance-lab/appsscript.json','utf8');
await mkdir(out,{recursive:true});await Promise.all([writeFile(out+'Code.gs',code),writeFile(out+'Index.html',await readFile(dir+'Index.html','utf8')),writeFile(out+'appsscript.json',manifest)]);
console.log('Jie combined isolated portal artifact; no deployment');
