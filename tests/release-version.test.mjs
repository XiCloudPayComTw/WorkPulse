import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('application release labels and lockfile match package version before building',()=>{
 const pkg=JSON.parse(read('package.json')),lock=JSON.parse(read('package-lock.json'));
 assert.equal(lock.version,pkg.version);
 assert.equal(lock.packages[''].version,pkg.version);
 const main=read('src/app/main.js');
 assert.doesNotMatch(main,/\bv\d+\.\d+\.\d+\b/,'hard-coded application version');
 const labels=main.match(/\+APP_VERSION\+buildSuffix\(\)|\$\{APP_VERSION\}\$\{buildSuffix\(\)\}/g)||[];
 assert.equal(labels.length,5,'all five application release labels must use the version module');
});
