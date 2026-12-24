import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveWorkspaceView,desktopWorkspaceNavigation,visibleNavigation,visibleMobileNavigation,viewFromHash} from '../src/app/navigation.js';
test('attendance is the default across layouts; authorized reports remain last',()=>{
 for(const [cloud,role,mobile,home] of [[false,undefined,false,'insights'],[true,'admin',false,'insights'],[true,'guest',false,'overview'],[true,undefined,false,'overview'],[false,undefined,true,'insights'],[true,'admin',true,'insights'],[true,'guest',true,'overview']]){
  assert.equal(resolveWorkspaceView(viewFromHash('#/overview'),cloud,role,mobile),home);
  assert.equal(resolveWorkspaceView(viewFromHash(''),cloud,role,mobile),'attendance');
  const menu=desktopWorkspaceNavigation(cloud,role,mobile);
  assert.equal(menu[0].id,'attendance');
  if(home==='insights')assert.equal(menu.at(-1).id,'insights');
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
