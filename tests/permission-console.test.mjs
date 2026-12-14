import test from 'node:test';
import assert from 'node:assert/strict';
import {createDemoConsole,previewSelection} from '../candidates/permissions/console-model.mjs';
test('展示角色聯集及來源與既有目錄一致',()=>{
 const d=createDemoConsole(),m=d.readCompany('jie').memberships[0],p=previewSelection(m);
 assert.ok(p.valid);assert.ok(p.rows.find(x=>x.key==='artwork.write').effective);assert.equal(p.rows.find(x=>x.key==='attendance.export.all').effective,false);
});
test('展示編輯須具備瀏覽，停用後預覽不允許能力',()=>{
 const d=createDemoConsole(),m=d.readCompany('jie').memberships[0];
 m.roles=[];m.grants=['artwork.write'];assert.equal(previewSelection(m).valid,false);
 m.roles=['artwork-editor'];m.active=false;assert.ok(previewSelection(m).valid);assert.ok(previewSelection(m).rows.every(x=>!x.effective));
});
test('展示儲存與公司隔離、版本及稽核使用既有儲存契約',()=>{
 const d=createDemoConsole(),before=d.readCompany('dian'),j=d.readCompany('jie'),m=j.memberships[0];
 m.roles=['artwork-viewer'];assert.ok(d.save(m,j.revision).ok);assert.equal(d.readCompany('jie').audit.length,1);
 assert.deepEqual(d.readCompany('dian').memberships,before.memberships);assert.equal(d.readCompany('dian').audit.length,0);
 assert.equal(d.save(m,j.revision).reason,'revision-conflict');assert.equal(createDemoConsole().readCompany('jie').revision,0);
});
