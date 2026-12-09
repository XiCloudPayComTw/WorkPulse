import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDispatchRoster,appendRosterPerson,renderRosterPicker} from '../src/features/dispatch/roster.js';
const roster={companyId:'dian',version:1,revision:2,people:[{id:'one',name:'甲',active:true},{id:'two',name:'乙',active:false},{id:'three',name:'丙<',active:true}]};
test('dispatch roster validates scope and rejects invalid or duplicate records',()=>{
 assert.equal(validateDispatchRoster(roster).people.length,3);
 assert.throws(()=>validateDispatchRoster({...roster,companyId:'jie'}),/回應異常/);
 assert.throws(()=>validateDispatchRoster({...roster,people:[roster.people[0],roster.people[0]]}),/回應異常/);
});
test('dispatch picker adds only active names without duplicating or replacing manual entries',()=>{
 assert.equal(appendRosterPerson('外部人員','one',roster),'外部人員、甲');
 assert.equal(appendRosterPerson('外部人員、甲','one',roster),'外部人員、甲');
 assert.equal(appendRosterPerson('甲','two',roster),'甲');
 assert.match(renderRosterPicker(roster,1),/丙&lt;/);
 assert.doesNotMatch(renderRosterPicker(roster,1),/value="two"/);
});
