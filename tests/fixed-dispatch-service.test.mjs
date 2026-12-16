import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixedDispatchService} from '../candidates/dispatch/fixed-dispatch-service.mjs';
const scope='a'.repeat(64),draft={date:'2026-12-15',duration:'full',location:'測試現場',tasks:[{work:'施工',people:'測試員工'}],note:''};
function fixture(){let company='dian',roles=['dispatch-viewer'],active=true,locked=false,stored=null,writes=0,lose=false;
 const service=createFixedDispatchService({readIdentity:()=>({companyId:company,employeeId:'a',activeEmployeeIds:active?['a']:[]}),readMemberships:()=>[{companyId:'dian',principalId:'a',employeeId:'a',active:true,roles,grants:[]}],readScope:()=>scope,assertOwner:()=> 'owner@example.test',withLock:fn=>{assert.equal(locked,false);locked=true;try{return fn();}finally{locked=false;}},readText:()=>stored,replaceText:(date,expected,text)=>{assert.ok(locked);assert.equal(expected,stored);stored=text;writes++;if(lose)throw Error('lost');return true;}});
 return {service,roles:v=>{roles=v;},company:v=>{company=v;},active:v=>{active=v;},lose:v=>{lose=v;},writes:()=>writes};
}
test('Dian viewer read only, editor exact replay, revoke and Jie identity denied',()=>{
 const h=fixture(),s=h.service,p={draft,expectedRevision:0,requestId:'dispatch-request-01'};
 assert.equal(s.status('token').canWrite,false);assert.equal(s.read('token',scope,draft.date).revision,0);assert.throws(()=>s.save('token',scope,p),/授權/);
 h.roles(['dispatch-editor']);assert.equal(s.status('token').canWrite,true);h.lose(true);assert.throws(()=>s.save('token',scope,p),/lost/);h.lose(false);
 assert.equal(s.save('token',scope,p).deduplicated,true);assert.equal(h.writes(),1);assert.throws(()=>s.save('token',scope,{...p,draft:{...draft,note:'異動'}}),/原請求/);
 h.company('jie');assert.equal(s.status('token').allowed,false);h.company('dian');h.active(false);assert.throws(()=>s.read('token',scope,draft.date),/身分/);assert.equal(s.read(null,scope,draft.date).revision,1);
});
