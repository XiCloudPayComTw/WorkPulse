import test from 'node:test';
import assert from 'node:assert/strict';
import {validMemberEmail,validateDispatchMembers,dispatchIdentityMessage,renderMemberPanel} from '../src/features/dispatch/members.js';
const r={companyId:'dian',version:1,activation:'staged',revision:1,domain:'example.com',people:[{id:'p1',name:'甲',active:true,email:'staff@example.com',role:'editor'}]};
test('membership settings are explicitly staged, exact domain and unique',()=>{
 assert.equal(validMemberEmail(' A@example.com ','example.com'),true);
 assert.equal(validMemberEmail('a@example.com.evil','example.com'),false);
 assert.equal(validateDispatchMembers(r),r);
 assert.throws(()=>validateDispatchMembers({...r,activation:'enabled'}),/異常/);
 assert.throws(()=>validateDispatchMembers({...r,people:[...r.people,{...r.people[0],id:'p2'}]}),/異常/);
 assert.match(renderMemberPanel({data:r}),/尚未開放員工登入/);
});
test('identity check never treats a staged role as activated login',()=>{
 const base={companyId:'dian',version:1,activation:'staged',status:'staged',role:'viewer'};
 assert.match(dispatchIdentityMessage(base),/尚未開放/);
 assert.match(dispatchIdentityMessage({...base,status:'unverified',role:null}),/無法確認/);
 assert.throws(()=>dispatchIdentityMessage({...base,role:'admin'}),/異常/);
 assert.throws(()=>dispatchIdentityMessage({...base,activation:'enabled'}),/異常/);
});
