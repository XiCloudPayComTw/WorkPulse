import test from 'node:test';
import assert from 'node:assert/strict';
import {fixedPortalRoutes,projectFixedPortal,createFixedPortalNavigation} from '../candidates/portal/fixed-portal-navigation.mjs';
import {visibleNavigation} from '../src/app/navigation.js';
const grant=(companyId,service,owner=false)=>({companyId,service,owner,allowed:true});
test('candidate uses independent service verdicts, not guest/admin role or other company',()=>{
 const grants=[grant('jie','attendance'),grant('jie','report'),grant('jie','permissions'),grant('dian','dispatch')];
 assert.deepEqual(projectFixedPortal('jie',grants).map(x=>x.id),['attendance','insights']);
 assert.deepEqual(projectFixedPortal('dian',grants).map(x=>x.id),['dispatch']);
 assert.deepEqual(projectFixedPortal('third',grants),[]);
 assert.deepEqual(projectFixedPortal('jie',[grant('jie','permissions',true)]).map(x=>x.id),['team']);
 assert.deepEqual(projectFixedPortal('jie',[grant('jie','attendance'),grant('jie','attendance')]),[]);
 assert.ok(!visibleNavigation(true,'guest').some(x=>x.id==='insights')); // formal routing remains untouched
 assert.equal(new Set(fixedPortalRoutes.map(x=>x.companyId+':'+x.id)).size,fixedPortalRoutes.length);
});
test('route revalidation, company switch and stale completion never reveal old content',async()=>{
 let allowed=true,resolve,delay=false;const shown=[],cleared=[];
 const controller=createFixedPortalNavigation({readGrant:async r=>{if(delay&&r.service==='attendance')return new Promise(a=>{resolve=a;});return {...r,owner:false,allowed:allowed&&['attendance','dispatch'].includes(r.service)};},clearView:()=>cleared.push(true),showView:r=>shown.push(r.id)});
 await controller.selectCompany('jie');assert.equal(await controller.open('attendance'),true);assert.deepEqual(shown,['attendance']);
 allowed=false;assert.equal(await controller.open('attendance'),false);assert.equal(controller.snapshot().routes.length,0);
 allowed=true;await controller.selectCompany('jie');delay=true;const old=controller.open('attendance');await controller.selectCompany('dian');resolve(grant('jie','attendance'));assert.equal(await old,false);
 assert.equal(controller.snapshot().companyId,'dian');assert.equal(await controller.open('dispatch'),true);assert.deepEqual(shown,['attendance','dispatch']);
 controller.invalidate();assert.equal(await controller.open('dispatch'),false);assert.ok(cleared.length>=5);
});

test('bulk status is queried once and route is reverified before display',async()=>{
 let bulk=0,one=0,allowed=true;const shown=[];
 const c=createFixedPortalNavigation({readGrants:async id=>{bulk++;return [grant(id,'attendance'),grant(id,'report')];},readGrant:async r=>{one++;return {...r,owner:false,allowed};},clearView:()=>{},showView:r=>shown.push(r.id)});
 await c.selectCompany('jie');assert.equal(bulk,1);assert.equal(one,0);
 assert.equal(await c.open('attendance'),true);allowed=false;assert.equal(await c.open('insights'),false);assert.equal(one,2);assert.deepEqual(shown,['attendance']);
});
