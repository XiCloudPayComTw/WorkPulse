// 只組裝隔離員工驗收三檔；沿用已建置的六頁 Index，不改正式 dist-gas 或 Pages。
import {build} from 'vite';
import {readFile,mkdir,writeFile,cp} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,emptyOutDir:false,lib:{entry:resolve('src/features/artwork/server-entry.js'),name:'WorkPulseArtworkServer',formats:['iife']}}});
const chunks=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);
let adapter=await readFile('apps-script/artwork/ArtworkCandidate.gs','utf8');
// 僅此驗收產物插入專用資源守衛；真候選原檔及正式三檔保持不變。
const anchor="var book=SpreadsheetApp.openById(id),sheet=book.getSheetByName('ArtworkEvents');";
assert.equal(adapter.split(anchor).length,2);
adapter=adapter.replace(anchor,anchor+'\n wpArtworkIntegrationLabValidateBook_(book,id);');
const integration=await readFile('apps-script/artwork/ArtworkIntegrationCandidate.gs','utf8'),lab=await readFile('apps-script/artwork/ArtworkIntegrationLab.gs','utf8');
const exposed=[...(adapter+'\n'+integration+'\n'+lab).matchAll(/^function\s+(\w+)\s*\(/gm)].map(m=>m[1]).filter(n=>!n.endsWith('_')).sort();
assert.deepEqual(exposed,['doGet','wpArtworkLabExecute','wpArtworkLabRead','wpArtworkLabStatus']);
const code=chunks[0].code+'\n'+adapter+'\n'+integration+'\n'+lab;
const scope=vm.createContext({});vm.runInContext(code,scope);assert.equal(typeof scope.wpArtworkLabExecute,'function');
const out=resolve('artifacts/artwork-integration-lab');await mkdir(out,{recursive:true});
const html=await readFile('artifacts/artwork-gas-lab/Index.html','utf8');
assert.match(html,/隔離/);
await writeFile(resolve(out,'Code.gs'),code);
await writeFile(resolve(out,'Index.html'),html.replace('</head>','<style>body:before{display:block;padding:8px 16px;background:#f0e8fc;color:#6433b8;font-weight:650;content:"員工讀寫授權隔離驗收・禁止正式資料"}</style></head>'));
await cp('artifacts/artwork-gas-lab/appsscript.json',resolve(out,'appsscript.json'));
console.log('美工員工讀寫授權隔離三檔：無正式入口或部署步驟');
