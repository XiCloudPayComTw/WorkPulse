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
  wpUnified_:()=>true,wpConfig_:()=>({adminEmail:'owner@example.test',sheetId:'synthetic-control'}),wpPrimaryOwnerAssert_:()=>{if(!owner)throw Error('owner required');},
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

test('個別裝置撤權不影響其他裝置，原 grant 不得復活已撤銷的憑證',()=>{
 const h=harness(),c=h.context;h.mode();
 const ga=c.wpAccessUnlock(h.prepare('a')),a=c.wpAccessBind('a',ga.token);
 const gb=c.wpAccessUnlock(h.prepare('a')),b=c.wpAccessBind('a',gb.token);
 const gc=c.wpAccessUnlock(h.prepare('b')),other=c.wpAccessBind('b',gc.token);
 const aId=c.wpCodeSessionVerify_(a.token).nonce;
 const listed=c.wpListPersonalDevices_();assert.equal(listed.length,3);
 assert.deepEqual(Object.keys(listed[0]).sort(),['createdAt','deviceId','expiresAt','personId']);
 assert.equal(h.props.get('WORKPULSE_PERSONAL_DEVICES').includes(a.token),false);
 h.props.set('WORKPULSE_DEVICE_TARGET',aId);h.owner(false);
 assert.throws(()=>c.wpListPersonalDevices_(),/owner/);assert.throws(()=>c.wpRevokePersonalDevice_(),/owner/);
 h.owner(true);assert.equal(c.wpRevokePersonalDevice_().revoked,true);
 assert.equal(c.wpRevokePersonalDevice_().revoked,true);
 assert.throws(()=>c.wpCodeSessionVerify_(a.token),/撤銷/);assert.throws(()=>c.wpAccessBind('a',ga.token),/撤銷/);
 assert.equal(c.wpCodeSessionVerify_(b.token).personId,'a');assert.equal(c.wpCodeSessionVerify_(other.token).personId,'b');
 assert.equal(c.wpListPersonalDevices_().length,2);
 h.advance(6*60*1000);assert.throws(()=>c.wpAccessBind('a',ga.token),/無效/);assert.throws(()=>c.wpCodeSessionVerify_(a.token),/撤銷/);
});
test('30 天到期後需重新配對，失落或損毀的裝置清冊不接受舊簽章',()=>{
 const h=harness(),c=h.context;h.mode();
 const g=c.wpAccessUnlock(h.prepare('a')),a=c.wpAccessBind('a',g.token);
 const raw=h.props.get('WORKPULSE_PERSONAL_DEVICES');
 h.props.delete('WORKPULSE_PERSONAL_DEVICES');assert.throws(()=>c.wpCodeSessionVerify_(a.token),/撤銷/);
 h.props.set('WORKPULSE_PERSONAL_DEVICES','[]');assert.throws(()=>c.wpCodeSessionVerify_(a.token),/清冊異常/);
 h.props.set('WORKPULSE_PERSONAL_DEVICES',raw);h.advance(30*24*60*60*1000+1);
 assert.throws(()=>c.wpCodeSessionVerify_(a.token),/無效/);
 const fresh=c.wpAccessUnlock(h.prepare('a')),b=c.wpAccessBind('a',fresh.token);
 assert.notEqual(b.token,a.token);assert.equal(c.wpCodeSessionVerify_(b.token).personId,'a');assert.equal(c.wpListPersonalDevices_().length,1);
});
test('裝置容量不足時不核發憑證，不覆寫已有清冊',()=>{
 const h=harness(),c=h.context;h.mode();const g=c.wpAccessUnlock(h.prepare('a')),now=Date.now();
 const full=Object.fromEntries(Array.from({length:40},(_,i)=>[(i+100).toString(16).padStart(32,'0'),{personId:'a',createdAt:now-1000,grantUntil:now+1000,expiresAt:now-1000+30*24*60*60*1000,revokedAt:0}]));
 const raw=JSON.stringify(full);h.props.set('WORKPULSE_PERSONAL_DEVICES',raw);
 assert.throws(()=>c.wpAccessBind('a',g.token),/容量不足/);assert.equal(h.props.get('WORKPULSE_PERSONAL_DEVICES'),raw);
});

test('個人裝置在到期前七天才續期，重送舊憑證返回相同結果',()=>{
 const h=harness(),c=h.context;h.mode();const g=c.wpAccessUnlock(h.prepare('a')),a=c.wpAccessBind('a',g.token);
 assert.equal(c.wpAccessRenew({action:'renew'},a.token).token,a.token);
 assert.throws(()=>c.wpAccessRenew({action:'renew',personId:'b'},a.token),/請求無效/);
 assert.throws(()=>c.wpAccessRenew({action:'renew'},g.token),/請求無效/);
 h.advance(24*86400000);
 const b=c.wpAccessRenew({action:'renew'},a.token);assert.equal(b.expiresAt-a.expiresAt,24*86400000);
 assert.notEqual(b.token,a.token);assert.equal(c.wpCodeSessionVerify_(b.token).nonce,c.wpCodeSessionVerify_(a.token).nonce);
 assert.equal(c.wpAccessRenew({action:'renew'},a.token).token,b.token);
 assert.equal(c.wpAccessRenew({action:'renew'},b.token).token,b.token);
 h.advance(7*86400000);assert.throws(()=>c.wpAccessRenew({action:'renew'},a.token),/無效/);
 assert.equal(c.wpCodeSessionVerify_(b.token).personId,'a');
});
test('續期最多延至首次配對365天，不支援過期、撤權或停用人員',()=>{
 const h=harness(),c=h.context;h.mode();const g=c.wpAccessUnlock(h.prepare('a'));let session=c.wpAccessBind('a',g.token);
 const limit=session.expiresAt+335*86400000;
 for(let i=0;i<14;i++){h.advance(24*86400000);session=c.wpAccessRenew({action:'renew'},session.token);assert.ok(session.expiresAt<=limit);}
 assert.equal(session.expiresAt,limit);
 h.people.splice(0,1);assert.throws(()=>c.wpAccessRenew({action:'renew'},session.token),/停用/);
 h.people.push({id:'a',name:'員工 A'});h.props.set('WORKPULSE_DEVICE_TARGET',c.wpCodeSessionVerify_(session.token).nonce);c.wpRevokePersonalDevice_();
 assert.throws(()=>c.wpAccessRenew({action:'renew'},session.token),/撤銷/);
});
test('舊共用碼模式不支援續期',()=>{
 const h=harness(),c=h.context,g=c.wpAccessUnlock(h.props.get('WORKPULSE_SHARED_ACCESS_CODE')),a=c.wpAccessBind('a',g.token);
 assert.throws(()=>c.wpAccessRenew({action:'renew'},a.token),/不支援續期/);
});
