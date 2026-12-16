import test from 'node:test';
import assert from 'node:assert/strict';
import {resumeFixedEntry} from '../candidates/permissions/fixed-entry-resume.mjs';
const token='v3.'+'a'.repeat(32)+'.'+'b'.repeat(43),scope='c'.repeat(43),active={status:'active',deviceId:'a'.repeat(32),employeeId:'test-a',expiresAt:100,hardExpiresAt:200};
test('resume keeps exact existing token and confirms server identity',async()=>{
 const p={token,scope,readCredential:()=>token,resume:async(t,s)=>{assert.equal(t,token);assert.equal(s,scope);return active;}};
 assert.equal((await resumeFixedEntry(p)).employeeId,'test-a');
 for(const status of ['pending','invalid','unavailable','scope-changed'])await assert.rejects(resumeFixedEntry({...p,resume:async()=>({status})}));
 await assert.rejects(resumeFixedEntry({...p,resume:async()=>({...active,deviceId:'other'})}));
 let current=token;await assert.rejects(resumeFixedEntry({...p,readCredential:()=>current,resume:async()=>{current=null;return active;}}),/變更/);
});
