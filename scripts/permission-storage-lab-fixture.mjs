// 以既有候選格式產生固定合成快照；不讀正式資料，不需 GAS。
import assert from 'node:assert/strict';
import {syntheticHistory} from './performance/permission-partition-scale.mjs';
import {encodePartitions,decodePartitions} from '../candidates/permissions/partition-codec.mjs';
export function permissionLabFixtureSource(){
 const fixtures=[0,150].map(revision=>{
  const state=syntheticHistory(5,'expanded',revision),bundle=encodePartitions(state);
  assert.deepEqual(decodePartitions(bundle),state);
  return {revision,...bundle};
 });
 return 'const WP_PERMISSION_LAB_FIXTURES = '+JSON.stringify(fixtures)+';\n';
}
