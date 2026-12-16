import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewRoles,ROLE_STORAGE_KEY} from '../demo-preview/preview-roles.mjs';
import {createPreviewStorage} from '../demo-preview/preview-storage.mjs';
const backing=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),keys:()=>[...m.keys()]};};
test('role union, target restriction, cross-company, owner-only changes and audit',()=>{
 const store=backing(),r=createPreviewRoles(store);
 assert.equal(r.check('sim-dev','jie','accounting.calculate',null).allowed,true);
 assert.equal(r.check('sim-dev','jie','journal.write.self','sim-design').allowed,false);
 assert.equal(r.check('sim-dev','dian','dispatch.read',null).allowed,false);
 assert.throws(()=>r.change('sim-dev','jie','sim-dev',{active:true,roles:['operations-manager'],grants:[]}));
 r.change('owner','jie','sim-dev',{active:true,roles:['staff','accountant','artwork-editor'],grants:[]});
 assert.equal(r.check('sim-dev','jie','artwork.write',null).allowed,true);
 assert.throws(()=>r.change('owner','jie','sim-dev',{active:true,roles:[],grants:['artwork.write']}));
 r.change('owner','jie','sim-dev',{active:false,roles:['staff'],grants:[]});
 assert.equal(r.check('sim-dev','jie','journal.read.self','sim-dev').allowed,false);
 assert.ok(r.snapshot().audit.some(a=>a.action==='denied'&&a.actor==='sim-dev'&&a.companyId==='jie'));
 assert.ok(r.snapshot().audit.some(a=>a.action==='role-save'&&a.actor==='owner'&&a.companyId==='jie'&&a.detail.includes('→')));
 assert.ok(r.snapshot().audit.some(a=>a.action==='denied'&&a.detail.includes('owner-required')));
 assert.equal(createPreviewRoles(store).membership('jie','sim-dev').active,false);
});
test('preview persistence isolates root, clears only its own data, never persists payroll',()=>{
 const b=backing();b.setItem('workpulse:v1','root');const s=createPreviewStorage({},b),j=JSON.stringify({version:1,employees:[],journals:[]});
 s.setItem('workpulse:v1',j);s.setItem('payroll-secret','100');s.setItem('workpulse-attendance-v1',JSON.stringify([{monthlyWage:10}]));
 const next=createPreviewStorage({},b);assert.equal(next.getItem('workpulse:v1'),j);assert.equal(next.getItem('payroll-secret'),null);assert.equal(next.getItem('workpulse-attendance-v1'),null);assert.equal(b.getItem('workpulse:v1'),'root');
 const role=createPreviewRoles(next);role.change('owner','jie','sim-dev',{active:false,roles:['staff'],grants:[]});assert.ok(createPreviewStorage({},b).getItem(ROLE_STORAGE_KEY));
 next.clear();assert.deepEqual(b.keys(),['workpulse:v1']);
});

test('existing audit records remain readable and new audit identifies actor and company',()=>{
 const store=backing(),r=createPreviewRoles(store),seed=r.snapshot();
 seed.audit=[{at:'2026-12-16T00:00:00.000Z',action:'allowed',subject:'sim-dev',detail:'jie:accounting.calculate / allowed'}];
 store.setItem(ROLE_STORAGE_KEY,JSON.stringify(seed));const restored=createPreviewRoles(store);
 assert.equal(restored.snapshot().audit.length,1);
 restored.change('owner','dian','sim-dian-b',{active:true,roles:['dispatch-editor'],grants:[]});
 assert.ok(restored.snapshot().audit.some(a=>a.companyId==='dian'&&a.actor==='owner'&&a.subject==='sim-dian-b'));
 assert.equal(restored.membership('jie','sim-dev').roles.includes('accountant'),true);
});
