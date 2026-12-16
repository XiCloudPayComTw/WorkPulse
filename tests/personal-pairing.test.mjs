// 正式員工配對候選：在 VM 模擬 GAS 私有設定、簽章、鎖與有效名冊，非 Google 實機。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import vm from 'node:vm';
const source=readFileSync(new URL('../apps-script/shared/SharedAccess.gs',import.meta.url),'utf8');
function harness(){
 const props=new Map(Object.entries({WORKPULSE_ACCESS_MODE:'shared-code',WORKPULSE_SHARED_ACCESS_CODE:'legacy-code-'.padEnd(36,'a'),WORKPULSE_SESSION_SIGNING_KEY:'signing-key-'.padEnd(64,'b')}));
 let owner=true,seq=0,locked=false,now=Date.now();const people=[{id:'a',name:'員工 A'},{id:'b',name:'員工 B'}];
 const context=vm.createContext({
  Date:class extends Date{static now(){return now;}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k)??null,setProperty:(k,v)=>{props.set(k,v);},deleteProperty:k=>props.delete(k)})},
  Session:{getEffectiveUser:()=>({getEmail:()=> 'owner@example.test'})},
  wpUnified_:()=>true,wpConfig_:()=>({adminEmail:'owner@example.test'}),wpPrimaryOwnerAssert_:()=>{if(!owner)throw Error('owner required');},
  wsBook_:()=>({}),wsPeople_:()=>people,
  LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{assert.equal(locked,true);locked=false;}})},
  Utilities:{getUuid:()=> (++seq).toString(16).padStart(32,'0'),computeHmacSha256Signature:(v,k)=>createHmac('sha256',k).update(v).digest(),base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url')}
 });
 vm.runInContext(source,context);
 const mode=()=>props.set('WORKPULSE_PAIRING_MODE','personal-v1');
 const prepare=(id)=>{props.set('WORKPULSE_PAIRING_TARGET',id);const result=context.wpPreparePersonalPairing_();assert.equal(result.prepared,true);assert.equal(Object.hasOwn(result,'code'),false);return props.get('WORKPULSE_PAIRING_DISPLAY_CODE');};
 return {context,props,people,mode,prepare,owner:v=>owner=v,advance:ms=>now+=ms};
}
test('舊模式不改，切到逐人配對時舊共用碼與舊簽章失效',()=>{
 const h=harness(),c=h.context,legacy=h.props.get('WORKPULSE_SHARED_ACCESS_CODE');
 const g=c.wpAccessUnlock(legacy);assert.equal(g.people.length,2);const old=c.wpAccessBind('a',g.token);assert.equal(c.wpCodeSessionVerify_(old.token).personId,'a');
 h.mode();assert.throws(()=>c.wpCodeSessionVerify_(old.token),/無效/);assert.throws(()=>c.wpAccessUnlock(legacy),/不正確/);
});
test('持有者指定員工、一次性配對、只能綁定指定員工，重送綁定同人去重',()=>{
 const h=harness(),c=h.context;h.mode();const code=h.prepare('a');assert.match(code,/^[A-Za-z0-9_-]{43}$/);
 assert.equal(h.props.get('WORKPULSE_PERSONAL_PAIRING_STATE').includes(code),false);
 const g=c.wpAccessUnlock(code);assert.deepEqual(Array.from(g.people,p=>p.id),['a']);assert.equal(h.props.has('WORKPULSE_PAIRING_DISPLAY_CODE'),false);
 assert.throws(()=>c.wpAccessUnlock(code),/不正確/);assert.throws(()=>c.wpAccessBind('b',g.token),/指定員工/);
 const bound=c.wpAccessBind('a',g.token);assert.equal(c.wpAccessBind('a',g.token).token,bound.token);assert.equal(c.wpCodeSessionVerify_(bound.token).personId,'a');
 assert.throws(()=>c.wpAccessBind('b',bound.token),/不能切換/);
});
test('非持有者不能準備、舊未用碼重發失效、過期及停用員工拒絕',()=>{
 const h=harness(),c=h.context;h.mode();h.owner(false);assert.throws(()=>h.prepare('a'),/owner/);h.owner(true);
 const old=h.prepare('a'),next=h.prepare('b');assert.notEqual(old,next);assert.throws(()=>c.wpAccessUnlock(old),/不正確/);
 h.advance(11*60*1000);assert.throws(()=>c.wpAccessUnlock(next),/不正確/);
 const current=h.prepare('b');h.people.splice(1,1);assert.throws(()=>c.wpAccessUnlock(current),/停用/);assert.throws(()=>h.prepare('b'),/有效/);
});
test('無效設定與損毀配對狀態失敗關閉',()=>{
 const h=harness(),c=h.context;h.props.set('WORKPULSE_PAIRING_MODE','unknown');assert.throws(()=>c.wpAccessUnlock('anything'),/設定無效/);h.mode();
 h.props.set('WORKPULSE_PERSONAL_PAIRING_STATE','{"pending":null,"grants":[]}');assert.throws(()=>c.wpAccessUnlock('anything'),/狀態異常/);
});
