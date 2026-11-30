import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url);
test('manual GAS release retains CI package but no dedicated remote deployment workflow',()=>{
 const workflows=new URL('.github/workflows/',root);
 assert.deepEqual(readdirSync(workflows).filter(n=>/\.ya?ml$/.test(n)).sort(),['deploy.yml']);
 const ci=readFileSync(new URL('deploy.yml',workflows),'utf8');
 assert.match(ci,/npm run verify/);
 assert.match(ci,/npm run smoke:browser/);
 assert.match(ci,/workpulse-gas-unified-/);
 assert.match(ci,/path: dist-gas\/unified\//);
 assert.match(ci,/actions\/deploy-pages@v4/);
 assert.doesNotMatch(ci,/GAS_OAUTH|GAS_SCRIPT_ID|GAS_DEPLOYMENT_ID|script\.googleapis\.com|deploy-gas\.mjs/);
 for(const file of ['scripts/deploy-gas.mjs','tests/deploy-gas.test.mjs','docs/DEPLOY_GAS_V026.md'])assert.equal(existsSync(new URL(file,root)),false,file);
});
