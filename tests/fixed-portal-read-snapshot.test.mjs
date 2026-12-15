import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../candidates/portal/FixedPortalReadSnapshot.gs',import.meta.url),'utf8');
function harness(){
 let active='owner@example.test',effective=active,props={a:'one'},bulk=0,single=0,writes=0;
 const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperties:()=>{bulk++;return {...props};},getProperty:k=>{single++;return props[k]??null;},setProperty:(k,v)=>{writes++;props[k]=v;}})},Session:{getActiveUser:()=>({getEmail:()=>active}),getEffectiveUser:()=>({getEmail:()=>effective})}});
 vm.runInContext(source,ctx);
 return {ctx,props,changeOwner:()=>{active='other@example.test';},counts:()=>({bulk,single,writes})};
}
test('read snapshot is request local and mutations remain live outside it',()=>{
 const {ctx,counts,props}=harness();
 assert.equal(ctx.wpFixedPortalSnapshotRead_(()=>{for(let i=0;i<100;i++)assert.equal(ctx.wpFixedPortalProperties_().getProperty('a'),'one');return 'ok';}),'ok');
 assert.deepEqual(counts(),{bulk:2,single:0,writes:0});
 assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);
 ctx.wpFixedPortalProperties_().setProperty('a','two');assert.equal(props.a,'two');assert.equal(ctx.wpFixedPortalProperties_().getProperty('a'),'two');
 assert.throws(()=>ctx.wpFixedPortalSnapshotRead_(()=>ctx.wpFixedPortalProperties_().setProperty('a','no')),/唯讀/);
 assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);
 assert.equal(props.a,'two');
});
test('configuration and identity changes invalidate result and clear snapshot',()=>{
 const {ctx,props,changeOwner}=harness();
 assert.throws(()=>ctx.wpFixedPortalSnapshotRead_(()=>{props.a='changed';return 'old';}),/變更/);
 assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);
 assert.throws(()=>ctx.wpFixedPortalSnapshotRead_(()=>{changeOwner();return 'old';}),/變更/);
 assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);
 assert.throws(()=>ctx.wpFixedPortalSnapshotRead_(()=>ctx.wpFixedPortalSnapshotRead_(()=>true)),/重複/);
 assert.equal(ctx.WP_FIXED_PORTAL_READ_SNAPSHOT_,null);
});
