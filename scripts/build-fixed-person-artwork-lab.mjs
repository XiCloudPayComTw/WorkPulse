// Separate artifact: combines the verified fixed-person lab with the actual six-page artwork workspace.
import {build} from 'vite';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
async function bundle(entry,name){
 const r=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve(entry),name,formats:['iife']}}});
 const chunks=(Array.isArray(r)?r:[r]).flatMap(x=>x.output||[]);
 assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);return chunks[0].code;
}
const base='artifacts/fixed-person-role-lab/';
let code=await readFile(base+'Code.gs','utf8');
assert.equal(code.split('function doGet(e){').length,2);
code=code.replace('function doGet(e){','function wpFixedLabBasePage_(e){');
const raw=await readFile('apps-script/artwork/ArtworkCandidate.gs','utf8');
function extract(start,end){
 assert.equal(raw.split(start).length,2);assert.equal(raw.split(end).length,2);
 const a=raw.indexOf(start),b=raw.indexOf(end,a);assert.ok(b>a);
 return raw.slice(a,b);
}
// Include only the existing pure digest and bounded row decoder, not legacy Google-account gateway.
const helpers=extract('function wpArtworkCandidateReadRows_(', '// 備份及復原預檢')+'\n'+extract('function wpArtworkCandidateDigest_(', 'function wpArtworkCandidateMaintenance_(');
const server=await bundle('src/features/artwork/server-entry.js','WorkPulseArtworkServer');
const gateway=await readFile('apps-script/artwork/ArtworkFixedRoleCandidate.gs','utf8');
const lab=await readFile('apps-script/artwork/ArtworkFixedRoleLab.gs','utf8');
let html=await readFile('artwork-preview/gas-workspace.html','utf8');
const css=await readFile('artwork-preview/style.css','utf8'),ui=await bundle('artwork-preview/fixed-role-workspace-main.js','WorkPulseFixedArtwork');
const tag='<script type="module" src="./gas-workspace-main.js"></script>';
assert.equal(html.split(tag).length,2);assert.equal(html.split('<body>').length,2);
html=html.replace('<body>','<body data-scope="WP_FIXED_ARTWORK_SCOPE_PLACEHOLDER" data-owner="WP_FIXED_ARTWORK_OWNER_PLACEHOLDER">')
 .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'\n[hidden]{display:none!important}</style>')
 .replace(tag,()=>'<script>'+ui.replace(/<\/script/gi,'<\\/script')+'</script>')
 .replace('美工隔離雲端候選 v0.38.6-E2-B','固定員工美工隔離候選 v0.39.0-L');
assert.doesNotMatch(html,/<script\b[^>]*\bsrc\s*=|<script\b[^>]*type=["']module|seed-event-|workspace-request-/);
code='var WP_FIXED_ARTWORK_HTML='+JSON.stringify(html)+';\n'+code+'\n'+server+'\n'+helpers+'\n'+gateway+'\n'+lab;
const names=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]);
assert.equal(new Set(names).size,names.length);
assert.deepEqual(names.filter(n=>!n.endsWith('_')).sort(),['doGet','wpFixedLabApprove','wpFixedLabArtworkExecute','wpFixedLabArtworkRead','wpFixedLabArtworkStatus','wpFixedLabCheck','wpFixedLabPair','wpFixedLabRead','wpFixedLabResume','wpFixedLabRevoke','wpFixedLabSave','wpFixedLabUnlock']);
assert.doesNotMatch(code,/\b(?:DriveApp|UrlFetchApp)\s*\.|function wpSharedSaveJournal\(|function wpArtworkCandidateIdentity_\(/);
const ctx=vm.createContext({});vm.runInContext(code,ctx);assert.equal(typeof ctx.wpFixedLabArtworkExecute,'function');
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']};
const out='artifacts/fixed-person-artwork-lab';await mkdir(out,{recursive:true});
await Promise.all([writeFile(out+'/Code.gs',code),writeFile(out+'/Index.html',await readFile(base+'Index.html','utf8')),writeFile(out+'/appsscript.json',JSON.stringify(manifest,null,2)+'\n')]);
console.log('Fixed-person artwork isolated three-file lab; no deployment');
