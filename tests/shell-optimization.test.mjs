import test from 'node:test';
import assert from 'node:assert/strict';
import {visibleNavigation,visibleMobileNavigation,visibleDesktopNavigation,workspaceNavigationView,canShowWorkspaceReports,viewFromHash,createShellMarkupUpdater,COMPANY_WORKSPACES,DISPATCH_NAV,workspaceForView,canPreviewCompany,workspaceMenu,workspaceEntry,renderCompanySelector} from '../src/app/navigation.js';
test('finite immutable navigation policies reuse arrays without retaining identity or widening roles',()=>{
 const ids=a=>a.map(x=>x.id);
 const local=visibleNavigation(false),admin=visibleNavigation(true,'admin'),guest=visibleNavigation(true,'employee');
 assert.strictEqual(local,visibleNavigation(false,'admin'));assert.strictEqual(guest,visibleNavigation(true,'unknown'));
 assert.ok(Object.isFrozen(local)&&Object.isFrozen(admin)&&Object.isFrozen(guest));
 assert.deepEqual(ids(local),['attendance','overview','entry','history','settings','insights']);
 assert.deepEqual(ids(admin),[...ids(local).slice(0,-1),'team','insights']);
 assert.deepEqual(ids(guest),['attendance','overview','entry','history']);
 assert.deepEqual(ids(visibleMobileNavigation(true,'admin')),['attendance','entry','history','settings','team','insights']);
 assert.strictEqual(visibleMobileNavigation(true,'employee'),visibleMobileNavigation(true,'unknown'));
 assert.deepEqual(ids(visibleMobileNavigation(false)),['attendance','entry','history','settings','insights']);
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
 assert.deepEqual(ids(visibleDesktopNavigation(false)),['attendance','overview','entry','history','settings']);
 assert.deepEqual(ids(visibleDesktopNavigation(true,'admin')),['attendance','overview','entry','history','settings','team']);
 assert.deepEqual(ids(visibleDesktopNavigation(true,'guest')),['attendance','overview','entry','history']);
 assert.equal(workspaceNavigationView('insights'),'insights');assert.equal(viewFromHash('#/insights'),'insights');
 assert.ok(visibleNavigation(true,'admin').some(n=>n.id==='insights'));assert.ok(!visibleNavigation(true,'guest').some(n=>n.id==='insights'));
 for(const [cloud,role,mobile,expected] of [[false,null,false,true],[true,'admin',false,true],[true,'guest',false,false],[true,null,false,false],[true,'admin',true,true],[false,null,true,true]])assert.equal(canShowWorkspaceReports(cloud,role,mobile),expected);
});

test('company workspace menu preserves original role policy and preview remains owner or local only',()=>{
 const legacy=visibleDesktopNavigation(true,'admin');
 assert.strictEqual(workspaceMenu(legacy,'overview'),legacy);
 assert.strictEqual(workspaceMenu(legacy,'dispatch'),DISPATCH_NAV);
 assert.deepEqual(DISPATCH_NAV.map(x=>x.id),['dispatch']);
 assert.equal(workspaceForView('dispatch'),'dian');assert.equal(workspaceForView('insights'),'jie');
 assert.equal(viewFromHash('#/dispatch'),'dispatch');
 assert.equal(canPreviewCompany(false,false,null,'local'),true);
 assert.equal(canPreviewCompany(true,true,'admin','ready'),true);
 for(const [owner,role,phase] of [[false,'admin','ready'],[true,'employee','ready'],[true,'admin','loading'],[true,'admin','error']])assert.equal(canPreviewCompany(true,owner,role,phase),false);
 assert.equal(workspaceEntry('jie',false),'attendance');assert.equal(workspaceEntry('dian',false),null);assert.equal(workspaceEntry('dian',true),'dispatch');assert.equal(workspaceEntry('third',true),null);assert.equal(workspaceEntry('unknown',true),null);
 assert.equal(COMPANY_WORKSPACES.length,3);
 assert.match(renderCompanySelector('overview',false),/data-company="dian" aria-pressed="false" disabled/);
 assert.match(renderCompanySelector('dispatch',true),/data-company="dian" aria-pressed="true">/);
 assert.match(renderCompanySelector('dispatch',true),/data-company="third" aria-pressed="false" disabled/);
});

test('company selectors embed two supplied logos, no invented third logo',()=>{
 const html=renderCompanySelector('overview',true);
 assert.equal((html.match(/data:image\/webp;base64,/g)||[]).length,2);
 assert.equal((html.match(/width="32" height="32"/g)||[]).length,2);
 assert.match(html,/wp-company-logo-empty/);
});
