import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
for(const path of ['../candidates/portal/FixedJiePortalLab.gs','../candidates/dispatch/FixedDianLab.gs']){
 test('peer navigation validates only configured HTTPS deployment: '+path,()=>{
  let value='https://script.google.com/macros/s/peer-test/exec';
  const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=>value})},ScriptApp:{getService:()=>({getUrl:()=> 'https://script.google.com/macros/s/self-test/exec'})}});
  vm.runInContext(readFileSync(new URL(path,import.meta.url),'utf8'),c);
  assert.equal(c.wpFixedPeerUrl_('peer'),value);
  for(value of ['','https://example.com/macros/s/x/exec','https://script.google.com/macros/s/x/exec?token=secret','https://script.google.com/macros/s/x/dev','https://script.google.com/macros/s/self-test/exec'])assert.equal(c.wpFixedPeerUrl_('peer'),'');
 });
}
