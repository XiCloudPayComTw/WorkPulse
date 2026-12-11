// 獨立三檔 GAS 驗收包；不包含正式網站、維護 RPC、Drive 或自動部署。
import {build} from 'vite';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
async function bundle(entry,name){
 const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,emptyOutDir:false,lib:{entry:resolve(entry),name,formats:['iife']}}});
 const chunks=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
 assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);return chunks[0].code;
}
const gateway=await readFile('apps-script/artwork/ArtworkIsolatedGateway.gs','utf8');
const exposed=[...gateway.matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]).filter(n=>!n.endsWith('_')).sort();
assert.deepEqual(exposed,['doGet','wpArtworkLabExecute','wpArtworkLabRead','wpArtworkLabStatus']);
const code=await bundle('src/features/artwork/service.js','WorkPulseArtworkServer')+'\n'+gateway;
const scope=vm.createContext({});vm.runInContext(code,scope);assert.equal(typeof scope.wpArtworkLabExecute,'function');
const script=await bundle('artwork-preview/gas-workspace-main.js','WorkPulseArtworkGasWorkspace');
// 雲端包不得包含模擬伺服器的種子及模擬異常模式。
assert.doesNotMatch(script,/seed-event-|workspace-request-|示範洗衣店 /);
new vm.Script(script);
const template=await readFile('artwork-preview/gas-workspace.html','utf8'),tag='<script type="module" src="./gas-workspace-main.js"></script>';
const css=await readFile('artwork-preview/style.css','utf8');
assert.equal(template.split(tag).length,2);
const html=template.replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'\n[hidden]{display:none!important}</style>').replace(tag,()=>'<script>'+script.replace(/<\/script/gi,'<\\/script')+'</script>');
const manifest={timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']};
const out=resolve('artifacts/artwork-gas-lab');await mkdir(out,{recursive:true});
await Promise.all([writeFile(resolve(out,'Code.gs'),code),writeFile(resolve(out,'Index.html'),html),writeFile(resolve(out,'appsscript.json'),JSON.stringify(manifest,null,2)+'\n')]);
console.log('美工隔離 GAS 三檔驗收包（不得貼入正式專案）');
