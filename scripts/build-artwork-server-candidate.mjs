// 建置獨立 GAS 候選程式碼，僅輸出 CI artifact；不修改正式 dist-gas。
import {build} from 'vite';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,emptyOutDir:false,minify:false,lib:{entry:resolve('src/features/artwork/server-entry.js'),name:'WorkPulseArtworkServer',formats:['iife']}}});
const chunks=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);
const adapter=await readFile('apps-script/artwork/ArtworkCandidate.gs','utf8');
const recovery=await readFile('apps-script/artwork/ArtworkRecoveryCandidate.gs','utf8');
const schedule=await readFile('apps-script/artwork/ArtworkScheduleCandidate.gs','utf8');
const integration=await readFile('apps-script/artwork/ArtworkIntegrationCandidate.gs','utf8');
const code=chunks[0].code+'\n'+adapter+'\n'+recovery+'\n'+schedule+'\n'+integration;
new vm.Script(code,{filename:'ArtworkCandidate.gs'});
const scope=vm.createContext({});vm.runInContext(code,scope);assert.equal(typeof scope.WorkPulseArtworkServer.createArtworkService,'function');
assert.equal(typeof scope.WorkPulseArtworkServer.resolveArtworkAccess,'function');assert.equal(typeof scope.WorkPulseArtworkServer.artworkEntryCapability,'function');
assert.equal(typeof scope.WorkPulseArtworkServer.createArtworkBackup,'function');assert.equal(typeof scope.WorkPulseArtworkServer.previewArtworkRecovery,'function');
assert.equal(typeof scope.WorkPulseArtworkServer.previewArtworkArchive,'function');
assert.equal(typeof scope.WorkPulseArtworkServer.resolveArtworkIntegration,'function');
// 所有 GAS 函式保留私有尾碼，避免擴張正式 RPC 入口。
assert.ok([...(adapter+'\n'+recovery+'\n'+schedule+'\n'+integration).matchAll(/^function\s+(\w+)\s*\(/gm)].every(m=>m[1].endsWith('_')));
const out=resolve('artifacts/artwork-server-candidate');await mkdir(out,{recursive:true});await writeFile(resolve(out,'ArtworkCandidate.gs'),code);
console.log('美工伺服器候選程式：獨立產物，未加入正式 GAS。');
