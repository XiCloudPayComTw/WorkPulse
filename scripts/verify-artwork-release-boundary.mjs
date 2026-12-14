// 只讀檔案與產物清冊；不接 Google、不部署、不讀任何員工資料。
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {join,relative} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {decodeGasInlineScript} from './gas-inline.mjs';
import {checkProductionFile,checkProductionDigest,checkLabPackage,releaseBlockers,checkPermissionLabPackage,checkPermissionConsole,permissionReleaseBlockers} from './artwork-release-policy.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
// 遞迴核對每個普通檔案，拒絕符號連結及特殊檔案；清冊不含路徑外資料。
async function inventory(root,production=false){
 const files=[];
 async function walk(dir){
  for(const e of await readdir(dir,{withFileTypes:true})){
   const path=join(dir,e.name);
   if(e.isDirectory()){await walk(path);continue;}
   assert.ok(e.isFile(),'產物不得包含特殊檔案：'+path);
   const name=relative(root,path).replaceAll('\\','/'),raw=await readFile(path);
   if(production)checkProductionFile(name,/\.(?:html|js|mjs|gs|json|css|svg|txt|webmanifest)$/i.test(name)?raw.toString('utf8'):null);
   files.push({path:name,bytes:raw.length,sha256:digest(raw)});
  }
 }
 await walk(root);return files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
const pages=await inventory('dist',true),app=await readFile('dist/src/workpulse-app.js','utf8'),appSha=digest(app);
checkProductionDigest(appSha);
// Pages 發布 job 也直接驗證自身重新建置的產物，而非只信任上一個 job。
if(process.argv.includes('--pages-only')){console.log('正式 Pages 邊界及原網站 SHA-256 通過：'+appSha);}
else{
 const unified=await inventory('dist-gas/unified',true);
 assert.deepEqual(unified.map(f=>f.path).sort(),['Code.gs','Index.html','appsscript.json']);
 const gas=await readFile('dist-gas/unified/Index.html','utf8');
 assert.equal(decodeGasInlineScript(gas),app,'正式 GAS/Pages IIFE 不一致');
 const packages={pages,unified};
 for(const [name,dir,employee] of [['ownerLab','artifacts/artwork-gas-lab',false],['employeeLab','artifacts/artwork-integration-lab',true]]){
  const records=await inventory(dir),files={};
  // 持有者驗收包另有瀏覽器測試報告；三檔本體與報告分開檢查。
  for(const record of records){
   if(record.path==='browser-lab-report.json'&&!employee)continue;
   files[record.path]=await readFile(join(dir,record.path),'utf8');
  }
  checkLabPackage(files,{employee});packages[name]=records;
 }
 packages.combinedSimulation=await inventory('artifacts/workpulse-combined-simulation');
 assert.ok(packages.combinedSimulation.some(f=>f.path==='artwork-preview.html'));
 assert.ok(packages.combinedSimulation.some(f=>f.path==='index.html'));
 // 合併模擬版的兩份 HTML 禁止網路連線；不是正式授權。
 for(const name of ['index.html','artwork-preview.html'])assert.match(await readFile(join('artifacts/workpulse-combined-simulation',name),'utf8'),/connect-src 'none'/);
 const permissionDir='artifacts/permission-candidate/gas-storage-lab';
 const permissionRecords=await inventory(permissionDir),permissionFiles={};
 for(const record of permissionRecords)permissionFiles[record.path]=await readFile(join(permissionDir,record.path),'utf8');
 checkPermissionLabPackage(permissionFiles);packages.permissionStorageLab=permissionRecords;
 const consolePath='artifacts/permission-candidate/permission-console.html';
 const consoleHtml=await readFile(consolePath,'utf8');checkPermissionConsole(consoleHtml);
 packages.permissionConsole=[{path:'permission-console.html',bytes:Buffer.byteLength(consoleHtml,'utf8'),sha256:digest(consoleHtml)}];
 const report={schema:1,permissionProductionReady:false,permissionManualBlockers:permissionReleaseBlockers(),commit:process.env.GITHUB_SHA??null,run:process.env.GITHUB_RUN_ID??null,automatedBoundaryPassed:true,artworkProductionReady:false,manualBlockers:releaseBlockers(),applicationSha256:appSha,packages};
 await mkdir('artifacts/artwork-release-review',{recursive:true});
 await writeFile('artifacts/artwork-release-review/release-boundary.json',JSON.stringify(report,null,2)+'\n');
 console.log('美工發布邊界通過；正式美工上線仍阻擋（實機及人工驗收未完成）');
}
