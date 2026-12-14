// 僅輸出手動驗收工具，不加入正式 GAS 或 Pages，不部署。
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {permissionLabFixtureSource} from './permission-storage-lab-fixture.mjs';
const code=permissionLabFixtureSource()+await readFile('candidates/permissions/PermissionStorageLab.gs','utf8');
new vm.Script(code);
assert.deepEqual([...code.matchAll(/^function\s+(\w+)\s*\(/gm)].map(x=>x[1]),['runPermissionStorageLab']);
assert.doesNotMatch(code,/function doGet\(|openById\(|DriveApp|UrlFetchApp/);
const out='artifacts/permission-candidate/gas-storage-lab';
await mkdir(out,{recursive:true});
await writeFile(out+'/Code.gs',code);
await writeFile(out+'/appsscript.json',JSON.stringify({timeZone:'Asia/Taipei',runtimeVersion:'V8',exceptionLogging:'STACKDRIVER',oauthScopes:['https://www.googleapis.com/auth/spreadsheets.currentonly']},null,2)+'\n');
await writeFile(out+'/README.md',await readFile('docs/PERMISSION_STORAGE_LAB.md','utf8'));
console.log('Permission storage lab isolated editor-only artifact built');
