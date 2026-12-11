// 同步驗收獨立 HTML：候選同步控制器與記憶體伺服器，不加入正式發布。
import {build} from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,emptyOutDir:false,lib:{entry:resolve('artwork-preview/sync-main.js'),name:'WorkPulseArtworkSyncPreview',formats:['iife']}}});
const outputs=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
assert.equal(outputs.length,1);const chunk=outputs[0];assert.equal(chunk.type,'chunk');assert.equal(chunk.imports.length,0);assert.equal(chunk.dynamicImports.length,0);
const html=await readFile('artwork-preview/sync.html','utf8'),css=await readFile('artwork-preview/sync.css','utf8');
const link='<link rel="stylesheet" href="./sync.css">',script='<script type="module" src="./sync-main.js"></script>';
assert.equal(html.split(link).length,2);assert.equal(html.split(script).length,2);
const out=resolve('artifacts/artwork-sync-preview');await mkdir(out,{recursive:true});
await writeFile(resolve(out,'artwork-sync-preview.html'),html.replace(link,()=>'<style>'+css+'</style>').replace(script,()=>'<script>'+chunk.code.replace(/<\/script/gi,'<\\/script')+'</script>'));
console.log('美工同步驗收 HTML 已建立（不含正式 RPC）。');
