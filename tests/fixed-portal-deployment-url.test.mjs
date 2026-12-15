import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('portal URL accepts Google route variants and explicit isolated exec configuration',()=>{
 let url='',configured=null;
 const c=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>{assert.equal(k,'WP_FIXED_LAB_PORTAL_URL');return configured;}})},ScriptApp:{getService:()=>({getUrl:()=>url})}});
 vm.runInContext(readFileSync(new URL('../candidates/portal/FixedJiePortalLab.gs',import.meta.url),'utf8'),c);
 for(url of ['https://script.google.com/macros/s/test-id/exec','https://script.google.com/macros/u/2/s/test-id/exec','https://script.google.com/a/example.test/macros/s/test-id/exec','https://script.google.com/a/macros/example.test/s/test-id/exec'])assert.equal(c.wpFixedPortalUrl_(),'https://script.google.com/macros/s/test-id/exec');
 for(url of ['','https://example.test/macros/s/test-id/exec','https://script.google.com/macros/s/test-id/exec?token=x','https://script.google.com.evil.test/macros/s/test-id/exec'])assert.throws(()=>c.wpFixedPortalUrl_(),/網址未確認/);
 configured='https://script.google.com/macros/s/test-configured/exec';assert.equal(c.wpFixedPortalUrl_(),configured);
 configured='https://script.google.com/macros/s/test-id/dev';assert.throws(()=>c.wpFixedPortalUrl_(),/網址未確認/);
});
