import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('application release labels and lockfile match package version before building',()=>{
 const pkg=JSON.parse(read('package.json')),lock=JSON.parse(read('package-lock.json'));
 assert.equal(lock.version,pkg.version);
 assert.equal(lock.packages[''].version,pkg.version);
 const labels=read('src/app/main.js').match(/\bv\d+\.\d+\.\d+\b/g)||[];
 assert.ok(labels.length>=5,'missing application release labels');
 for(const label of labels)assert.equal(label,'v'+pkg.version,'application version mismatch');
});
