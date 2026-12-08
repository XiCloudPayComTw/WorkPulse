import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleNavigation,visibleMobileNavigation,visibleDesktopNavigation,workspaceNavigationView,canShowWorkspaceReports,viewFromHash,createShellMarkupUpdater} from '../src/app/navigation.js';
test('finite immutable navigation policies reuse arrays without retaining identity or widening roles',()=>{
 const ids=a=>a.map(x=>x.id);
 const local=visibleNavigation(false),admin=visibleNavigation(true,'admin'),guest=visibleNavigation(true,'employee');
 assert.strictEqual(local,visibleNavigation(false,'admin'));assert.strictEqual(guest,visibleNavigation(true,'unknown'));
 assert.ok(Object.isFrozen(local)&&Object.isFrozen(admin)&&Object.isFrozen(guest));
 assert.deepEqual(ids(local),['overview','attendance','entry','history','insights','settings']);
 assert.deepEqual(ids(admin),[...ids(local),'team']);
 assert.deepEqual(ids(guest),['overview','attendance','entry','history']);
 assert.deepEqual(ids(visibleMobileNavigation(true,'admin')),[...ids(guest),'team']);
 assert.strictEqual(visibleMobileNavigation(true,'employee'),visibleMobileNavigation(true,'unknown'));
 assert.deepEqual(ids(visibleMobileNavigation(false)),ids(guest));
});
test('shell markup updates only on changes, external invalidation or session teardown',()=>{
 const updater=createShellMarkupUpdater(),writes=[];
 const host={set innerHTML(value){writes.push(value);}};
 assert.equal(updater.sync(host,'a'),true);assert.equal(updater.sync(host,'a'),false);
 assert.equal(updater.sync(host,'b'),true);assert.equal(updater.sync(host,'b'),false);
 updater.invalidate(host);assert.equal(updater.sync(host,'b'),true);
 updater.clear();assert.equal(updater.sync(host,'b'),true);
 const next={set innerHTML(value){writes.push(value);}};assert.equal(updater.sync(next,'b'),true);
 assert.deepEqual(writes,['a','b','b','b','b']);
 assert.equal(updater.sync(null,'b'),false);
});

test('workspace groups reports into one visible navigation item without widening route permissions',()=>{
 const ids=items=>items.map(i=>i.id);
 assert.deepEqual(ids(visibleDesktopNavigation(false)),['overview','attendance','entry','history','settings']);
 assert.deepEqual(ids(visibleDesktopNavigation(true,'admin')),['overview','attendance','entry','history','settings','team']);
 assert.deepEqual(ids(visibleDesktopNavigation(true,'guest')),['overview','attendance','entry','history']);
 assert.equal(workspaceNavigationView('insights'),'overview');assert.equal(viewFromHash('#/insights'),'insights');
 assert.ok(visibleNavigation(true,'admin').some(n=>n.id==='insights'));assert.ok(!visibleNavigation(true,'guest').some(n=>n.id==='insights'));
 for(const [cloud,role,mobile,expected] of [[false,null,false,true],[true,'admin',false,true],[true,'guest',false,false],[true,null,false,false],[true,'admin',true,false],[false,null,true,false]])assert.equal(canShowWorkspaceReports(cloud,role,mobile),expected);
});
