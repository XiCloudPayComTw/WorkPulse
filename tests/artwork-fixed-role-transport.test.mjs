import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixedArtworkTransport} from '../src/features/artwork/fixed-role-transport.js';
const token='v3.'+'a'.repeat(32)+'.'+'K'.repeat(43),scope='a'.repeat(64);
function harness(){
 let ok,fail,current=token;const calls=[];
 const runner={withSuccessHandler(fn){ok=fn;return this;},withFailureHandler(fn){fail=fn;return this;}};
 for(const name of ['wpFixedLabArtworkStatus','wpFixedLabArtworkRead','wpFixedLabArtworkExecute'])runner[name]=(...args)=>{calls.push([name,...args]);ok(name.endsWith('Status')?{companyId:'jie',mode:'isolated-lab',scope,writesEnabled:false}:{scope,revision:0});};
 return {runner,calls,read:()=>current,set:v=>{current=v;}};
}
test('fixed artwork transport sends credential on every request and preserves confirmed scope',async()=>{
 const h=harness(),t=createFixedArtworkTransport(h.runner,{readCredential:h.read});assert.equal((await t.connect()).writesEnabled,false);await t.read();await t.execute({requestId:'original'});
 assert.deepEqual(h.calls,[['wpFixedLabArtworkStatus',token],['wpFixedLabArtworkRead',token,scope],['wpFixedLabArtworkExecute',token,scope,{requestId:'original'}]]);
 h.set(null);await assert.rejects(t.read(),/未確認/);assert.equal(h.calls.length,3);
});
test('employee cannot fall back to owner if credential is missing, owner must be explicit',async()=>{
 const h=harness();h.set(null);assert.throws(()=>createFixedArtworkTransport(h.runner,{readCredential:h.read}),/核定/);
 const t=createFixedArtworkTransport(h.runner,{readCredential:h.read,owner:true});await t.connect();await t.read();assert.deepEqual(h.calls,[['wpFixedLabArtworkStatus',null],['wpFixedLabArtworkRead',null,scope]]);
});
