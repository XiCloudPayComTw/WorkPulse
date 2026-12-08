import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url);
test('manual GAS release retains CI package but no dedicated remote deployment workflow',()=>{
 const workflows=new URL('.github/workflows/',root);
 assert.deepEqual(readdirSync(workflows).filter(n=>/\.ya?ml$/.test(n)).sort(),['deploy.yml','lifecycle-soak.yml']);
 const ci=readFileSync(new URL('deploy.yml',workflows),'utf8');
 assert.match(ci,/npm run verify/);
 assert.match(ci,/npm run smoke:browser/);
 assert.match(ci,/workpulse-gas-unified-/);
 assert.match(ci,/path: dist-gas\/unified\//);
 assert.match(ci,/actions\/deploy-pages@v4/);
 assert.doesNotMatch(ci,/GAS_OAUTH|GAS_SCRIPT_ID|GAS_DEPLOYMENT_ID|script\.googleapis\.com|deploy-gas\.mjs/);
 for(const file of ['scripts/deploy-gas.mjs','tests/deploy-gas.test.mjs','docs/DEPLOY_GAS_V026.md'])assert.equal(existsSync(new URL(file,root)),false,file);
});

test('manual lifecycle soak is read-only, bounded, and cannot deploy or auto-trigger',()=>{
 const workflow=readFileSync(new URL('.github/workflows/lifecycle-soak.yml',root),'utf8');
 assert.match(workflow,/^on:\n  workflow_dispatch:\npermissions:\n  contents: read\nconcurrency:/m);
 assert.match(workflow,/^jobs:\n  soak:\n    runs-on: ubuntu-latest\n    timeout-minutes: 60\n    steps:/m);
 assert.deepEqual([...workflow.matchAll(/^\s+(?:- )?uses: (.+)$/gm)].map(m=>m[1]),['actions/checkout@v4','actions/setup-node@v4','actions/upload-artifact@v4']);
 assert.deepEqual([...workflow.matchAll(/^\s+(?:- )?run: (.+)$/gm)].map(m=>m[1]),['npm ci --no-audit --no-fund','google-chrome --version','npm run stress:lifecycle:soak']);
 assert.equal((workflow.match(/^\s*permissions:/gm)||[]).length,1);
 assert.equal((workflow.match(/^\s*(?:- )?run:/gm)||[]).length,3);
 assert.match(workflow,/path: artifacts\/lifecycle-soak\.json/);
 assert.doesNotMatch(workflow,/\b(?:schedule|push|pull_request|workflow_call|secrets|environment|deploy|write-all|id-token):|GAS_OAUTH|GAS_SCRIPT_ID|GAS_DEPLOYMENT_ID|script\.googleapis\.com|deploy-gas\.mjs|actions\/deploy-pages|\bclasp\b|:\s*write\b/);
});
