import {build} from 'vite';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root='candidates/permissions/';
// Only these modules are company-specialized; never rewrite the shared policy catalog.
const targets=new Set(['fixed-role-store.mjs','fixed-person-access.mjs','fixed-role-console-ui.mjs','live-console.mjs','permission-journal.mjs','fixed-role-pair-ui.mjs']);
const companyPlugin={name:'fixed-dian-isolation',enforce:'pre',transform(code,id){
 const name=id.split('/').at(-1);if(!id.includes('/candidates/permissions/')||!targets.has(name))return;
 return code.replaceAll("'jie'","'dian'").replaceAll('workpulse:fixed-role-lab:','workpulse:fixed-dian-role-lab:').replaceAll('artworkRead','dispatchRead').replaceAll('artworkWrite','dispatchWrite').replaceAll('美工瀏覽','工作交代瀏覽').replaceAll('美工編輯','工作交代編輯');
}};

async function bundle(entry,name){
 const r=await build({configFile:false,plugins:[companyPlugin],publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve(root+entry),name,formats:['iife']}}});
 const chunks=(Array.isArray(r)?r:[r]).flatMap(x=>x.output||[]);
 assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);return chunks[0].code;
}
let shared=(await readFile('apps-script/shared/SharedAccess.gs','utf8')).replace('workpulse:fixed-person-session:','workpulse:dian:fixed-person-session:');
for(const [a,b] of Object.entries({WORKPULSE_ACCESS_MODE:'WP_FIXED_LAB_ACCESS_MODE',WORKPULSE_SHARED_ACCESS_CODE:'WP_FIXED_LAB_ACCESS_CODE',WORKPULSE_SESSION_SIGNING_KEY:'WP_FIXED_LAB_SIGNING_KEY',WORKPULSE_CODE_FAILURE_WINDOW:'WP_FIXED_LAB_FAILURE_WINDOW',WORKPULSE_FIXED_GRANTS:'WP_FIXED_LAB_UNUSED_GRANTS'}))shared=shared.replaceAll(a,b);
for(const name of ['wpAccessStatus','wpAccessUnlock','wpAccessBind'])shared=shared.replace('function '+name+'(','function '+name+'_(');
const gas=(await Promise.all(['FixedPersonDevice.gs','FixedPersonIdentity.gs','FixedPersonRoleConsole.gs','FixedPersonLab.gs'].map(p=>readFile(root+p,'utf8')))).map(s=>s.replaceAll("'jie'","'dian'").replaceAll('artwork.read','dispatch.read').replaceAll('artwork.write','dispatch.write').replaceAll('artworkRead','dispatchRead').replaceAll('artworkWrite','dispatchWrite').replaceAll('fixed-lab:','fixed-dian-lab:').replaceAll('WORKPULSE_FIXED_DEVICE_CANDIDATE_','WORKPULSE_DIAN_FIXED_DEVICE_CANDIDATE_').replaceAll('WORKPULSE_FIXED_ROLE_CANDIDATE_V1','WORKPULSE_DIAN_FIXED_ROLE_CANDIDATE_V1'));
let pair=await readFile(root+'fixed-role-pair.html','utf8');
const pairMarker='<script type="module" src="./fixed-role-pair-ui.mjs"></script>';
assert.equal(pair.split(pairMarker).length,2);
pair=pair.replaceAll('潔而樂','點石成金');
const pairUi=await bundle('fixed-role-pair-ui.mjs','WorkPulseFixedPair');
pair=pair.replace(pairMarker,()=>'<script>'+pairUi.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.doesNotMatch(pair,/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module/);
const server=await bundle('fixed-role-server.mjs','WorkPulseFixedRoles');
const dispatchBuild=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/dispatch/fixed-dispatch-service.mjs'),name:'WorkPulseFixedDispatch',formats:['iife']}}});
const dispatchChunks=(Array.isArray(dispatchBuild)?dispatchBuild:[dispatchBuild]).flatMap(x=>x.output||[]);assert.equal(dispatchChunks.length,1);assert.equal(dispatchChunks[0].type,'chunk');assert.equal(dispatchChunks[0].imports.length,0);
const dispatch=await readFile('candidates/dispatch/FixedDianLab.gs','utf8'),storage=await readFile('candidates/dispatch/FixedDianSheetStorage.gs','utf8');
const dispatchUi=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/dispatch/fixed-dispatch-ui.mjs'),name:'WorkPulseFixedDispatchUI',formats:['iife']}}});
const uiChunks=(Array.isArray(dispatchUi)?dispatchUi:[dispatchUi]).flatMap(x=>x.output||[]);assert.equal(uiChunks.length,1);assert.equal(uiChunks[0].type,'chunk');assert.equal(uiChunks[0].imports.length,0);
const template=await readFile('candidates/dispatch/fixed-dispatch.html','utf8'),tag='<script type="module" src="./fixed-dispatch-ui.mjs"></script>';assert.equal(template.split(tag).length,2);
const dispatchPage=template.replace(tag,()=>'<script>'+uiChunks[0].code.replace(/<\/script/gi,'<\\/script')+'</script>');
const code='var WP_FIXED_DIAN_DISPATCH_HTML='+JSON.stringify(dispatchPage)+';\n'+('var WP_FIXED_LAB_PAIR_HTML='+JSON.stringify(pair)+';\n'+server+'\n'+shared+'\n'+gas.join('\n').replace('function doGet(e){','function wpFixedDianBasePage_(e){')).replaceAll('WP_FIXED_LAB_','WP_FIXED_DIAN_LAB_')+'\n'+dispatchChunks[0].code+'\n'+storage+'\n'+dispatch;
const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
assert.equal(new Set(names).size,names.length);
assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),['doGet','wpFixedDianDispatchHistory','wpFixedDianDispatchRead','wpFixedDianDispatchSave','wpFixedDianDispatchStatus','wpFixedDianReadiness','wpFixedLabApprove','wpFixedLabCheck','wpFixedLabPair','wpFixedLabRead','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock']);
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wpSharedSaveJournal\(/);
const context=vm.createContext({});vm.runInContext(code,context);assert.equal(typeof context.wpFixedLabSave,'function');
let html=await readFile(root+'fixed-role-console.html','utf8');
const marker='<script type="module" src="./fixed-role-console-ui.mjs"></script>';assert.equal(html.split(marker).length,2);
const ui=await bundle('fixed-role-console-ui.mjs','WorkPulseFixedConsole');
html=html.replaceAll('潔而樂','點石成金').replace(marker,()=>'<script>'+ui.replace(/<\/script/gi,'<\\/script')+'</script>');
assert.doesNotMatch(html,/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module/);
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',dependencies:{enabledAdvancedServices:[{userSymbol:'Sheets',serviceId:'sheets',version:'v4'}]},oauthScopes:['https://www.googleapis.com/auth/userinfo.email','https://www.googleapis.com/auth/spreadsheets']};
const out='artifacts/fixed-person-dian-role-lab';await mkdir(out,{recursive:true});
await Promise.all([writeFile(out+'/Code.gs',code),writeFile(out+'/Index.html',html),writeFile(out+'/appsscript.json',JSON.stringify(manifest,null,2)+'\n')]);
console.log('固定員工角色隔離三檔（不含正式資料存取、不部署）');
