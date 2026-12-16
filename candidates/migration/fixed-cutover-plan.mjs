// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Pure cutover checklist state machine. Never changes deployment or storage.
// Evidence must be supplied by a future trusted operator/verification adapter.
export const cutoverStages=Object.freeze(['legacy','paused','verified-copy','candidate-read','candidate-write','rollback-paused']);
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys;
const stateValid=s=>exact(s,'candidate,legacy,revision,stage')&&sha(s.legacy)&&sha(s.candidate)&&s.legacy!==s.candidate&&Number.isSafeInteger(s.revision)&&s.revision>=0&&s.revision<Number.MAX_SAFE_INTEGER&&cutoverStages.includes(s.stage);
export function createCutoverPlan(legacy,candidate){const s={legacy,candidate,revision:0,stage:'legacy'};if(!stateValid(s))throw Error('cutover-state-invalid');return s;}
export function evaluateCutover(state,input){
 if(!stateValid(state)||!exact(input,'action,evidence,expectedRevision')||input.expectedRevision!==state.revision)throw Error('cutover-version-conflict');
 const e=input.evidence;
 if(!e||e.legacy!==state.legacy||e.candidate!==state.candidate||e.ownerConfirmed!==true)throw Error('cutover-evidence-unconfirmed');
 const requireKeys=keys=>{if(!keys.every(k=>e[k]===true))throw Error('cutover-gate-incomplete');};
 const verifyCopy=()=>{requireKeys(['legacyWritesStopped','candidateWritesStopped','pendingRequestsReconciled','backupRestoredOnCopy','preflightPassed','readParityPassed']);if(!digest(e.backupDigest)||!digest(e.copyDigest))throw Error('cutover-backup-unconfirmed');};
 const verifyRelease=()=>{requireKeys(['candidateCiPassed','candidateBrowserPassed','realGasPassed','companyIsolationPassed','roleRevocationPassed']);if(e.testedCommit!==state.candidate)throw Error('cutover-test-commit-mismatch');};
 let stage;
 switch(input.action){
 case 'pause':
  if(state.stage!=='legacy')throw Error('cutover-transition-invalid');requireKeys(['legacyWritesStopped','candidateWritesStopped']);stage='paused';break;
 case 'verify-copy':
  if(state.stage!=='paused')throw Error('cutover-transition-invalid');verifyCopy();verifyRelease();stage='verified-copy';break;
 case 'enable-read':
  if(state.stage!=='verified-copy')throw Error('cutover-transition-invalid');verifyCopy();verifyRelease();requireKeys(['candidateReadOnly','legacyWriteRouteDisabled']);stage='candidate-read';break;
 case 'enable-write':
  if(state.stage!=='candidate-read')throw Error('cutover-transition-invalid');verifyRelease();requireKeys(['legacyWritesStopped','legacyWriteRouteDisabled','readParityPassed','pendingRequestsReconciled','candidateWriteSmokeOnCopyPassed','rollbackDrillPassed']);stage='candidate-write';break;
 case 'begin-rollback':
  if(!['paused','verified-copy','candidate-read','candidate-write'].includes(state.stage))throw Error('cutover-transition-invalid');requireKeys(['legacyWritesStopped','candidateWritesStopped']);stage='rollback-paused';break;
 case 'restore-legacy':
  if(state.stage!=='rollback-paused')throw Error('cutover-transition-invalid');requireKeys(['legacyWritesStopped','candidateWritesStopped','candidateWritesReconciled','legacyReadParityPassed','pendingRequestsReconciled','rollbackOwnerApproved']);if(!digest(e.rollbackDigest))throw Error('cutover-rollback-unconfirmed');stage='legacy';break;
 default:throw Error('cutover-action-invalid');
 }
 return {...state,revision:state.revision+1,stage};
}
