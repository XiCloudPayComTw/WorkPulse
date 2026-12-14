// 獨立展示包，不進入 dist 或 GAS。
import {build} from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('candidates/permissions/console-ui.mjs'),name:'PermissionConsoleCandidate',formats:['iife']}}});
const outputs=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
assert.equal(outputs.length,1);const chunk=outputs[0];assert.equal(chunk.type,'chunk');assert.equal(chunk.imports.length,0);assert.equal(chunk.dynamicImports.length,0);
const html=await readFile('candidates/permissions/console.html','utf8'),marker='<script type="module" src="./console-ui.mjs"></script>';
assert.equal(html.split(marker).length,2);
const out='artifacts/permission-candidate';await mkdir(out,{recursive:true});
await writeFile(out+'/permission-console.html',html.replace(marker,()=>'<script>'+chunk.code.replace(/<\/script/gi,'<\\/script')+'</script>'));
console.log('Permission console isolated synthetic preview built');
