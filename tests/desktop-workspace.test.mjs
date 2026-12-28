import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveWorkspaceView,desktopWorkspaceNavigation,orderWorkspaceNavigation,visibleNavigation,visibleMobileNavigation,viewFromHash} from '../src/app/navigation.js';
test('attendance is the default across layouts; authorized settings remain last',()=>{
 for(const [cloud,role,mobile,home] of [[false,undefined,false,'insights'],[true,'admin',false,'insights'],[true,'guest',false,'overview'],[true,undefined,false,'overview'],[false,undefined,true,'insights'],[true,'admin',true,'insights'],[true,'guest',true,'overview']]){
  assert.equal(resolveWorkspaceView(viewFromHash('#/overview'),cloud,role,mobile),home);
  assert.equal(resolveWorkspaceView(viewFromHash(''),cloud,role,mobile),'attendance');
  const menu=desktopWorkspaceNavigation(cloud,role,mobile);
  assert.equal(menu[0].id,'attendance');
  if(home==='insights'){assert.equal(menu.at(-1).id,'settings');assert.ok(menu.findIndex(x=>x.id==='insights')<menu.findIndex(x=>x.id==='settings'));}
  assert.equal(menu.filter(x=>['overview','insights'].includes(x.id)).length,1);
  assert.equal(menu.some(x=>x.id==='insights'),home==='insights');
  assert.equal(resolveWorkspaceView('entry',cloud,role,mobile),'entry');
  assert.equal(resolveWorkspaceView('dispatch',cloud,role,mobile),'dispatch');
  assert.equal(visibleMobileNavigation(cloud,role).some(x=>x.id==='insights'),home==='insights');
  assert.equal(visibleNavigation(cloud,role).some(x=>x.id==='insights'),!cloud||role==='admin');
 }
});
test('legacy overview and explicit report hashes stay valid without changing access policy',()=>{
 assert.equal(viewFromHash('#/insights'),'insights');
 assert.equal(viewFromHash('#/overview'),'overview');
 assert.equal(resolveWorkspaceView('overview',true,'guest',false),'overview');
 assert.equal(visibleNavigation(true,'guest').some(x=>x.id==='insights'),false);
 assert.equal(desktopWorkspaceNavigation(true,'admin',false),desktopWorkspaceNavigation(true,'admin',false));
});

test('display ordering preserves authorized membership, artwork before analysis and settings last',()=>{
 for(const ids of [['attendance','entry','team','insights','design'],['attendance','entry','settings','insights'],['attendance','overview','entry','design'],['dispatch']]){
  const items=ids.map(id=>({id})),ordered=orderWorkspaceNavigation(items);
  assert.deepEqual([...ordered.map(x=>x.id)].sort(),[...ids].sort());
  assert.equal(ordered[0].id,ids[0]);
  if(ids.includes('insights'))assert.equal(ordered.at(-1).id,ids.includes('settings')?'settings':'team');
  if(ids.includes('design')&&ids.includes('insights'))assert.ok(ordered.findIndex(x=>x.id==='design')<ordered.findIndex(x=>x.id==='insights'));
  assert.deepEqual(items.map(x=>x.id),ids);
 }
});
