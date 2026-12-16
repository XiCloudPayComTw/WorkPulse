// Bearer credentials are separate from drafts, URLs, employee records and request payloads.
const WP_ACCESS_PREFIX='workpulse:shared-access:v1:';
export function validAccessScope(scope){return typeof scope==='string'&&/^[A-Za-z0-9_-]{43}$/.test(scope);}
export function accessSessionValid(value,now=Date.now()){
 return !!value&&typeof value.token==='string'&&/^v2\.\d{13}\.[a-f0-9]{32}\.[^.]{1,360}\.[A-Za-z0-9_-]{43}$/.test(value.token)&&
 Number.isSafeInteger(value.expiresAt)&&Number(value.token.split('.')[1])===value.expiresAt&&value.expiresAt>now&&value.expiresAt<=now+30*86400000+60000;
}
// Parse the signed token's person claim for consistency checks only; server verifies the signature.
export function accessSessionPerson(value,now=Date.now()){
 if(!accessSessionValid(value,now))return '';
 try{const id=decodeURIComponent(value.token.split('.')[3]);return id&&id.length<=120?id:'';}catch{return '';}
}
export function accessStorage(storage,scope,kind){
 if(!storage||!validAccessScope(scope)||!['person','tab','session'].includes(kind))return null;
 const prefix=WP_ACCESS_PREFIX+scope+':'+kind+':';
 return {getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,value),removeItem:key=>storage.removeItem(prefix+key)};
}
export function loadAccessSession(storage,scope,now=Date.now()){
 const s=accessStorage(storage,scope,'session');
 try{const raw=s?.getItem('credential');if(!raw)return null;const value=JSON.parse(raw);if(accessSessionValid(value,now))return {token:value.token,expiresAt:value.expiresAt};s.removeItem('credential');}catch{}
 return null;
}
export function rememberAccessSession(storage,scope,value){
 if(!accessSessionValid(value))return false;
 const s=accessStorage(storage,scope,'session');
 try{if(!s)return false;const raw=JSON.stringify({token:value.token,expiresAt:value.expiresAt});s.setItem('credential',raw);return s.getItem('credential')===raw;}catch{return false;}
}
export function forgetAccessSession(storage,scope){
 try{const s=accessStorage(storage,scope,'session');if(!s)return false;s.removeItem('credential');return !s.getItem('credential');}catch{return false;}
}

export function validAccessGrant(value,now=Date.now()){
 return !!value&&typeof value.token==='string'&&/^v1\.\d{13}\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(value.token)&&
 Number.isSafeInteger(value.expiresAt)&&Number(value.token.split('.')[1])===value.expiresAt&&value.expiresAt>now&&value.expiresAt<=now+360000&&
 Array.isArray(value.people)&&value.people.every(p=>typeof p.id==='string'&&p.id&&typeof p.name==='string');
}

/** Client-side consistency only. Server checks the signature, device and scope. */
export function accessRenewalDue(session,now=Date.now()){
 return accessSessionValid(session,now)&&session.expiresAt-now<=7*86400000;
}
export function accessRenewalValid(prior,next,now=Date.now()){
 return accessSessionValid(prior,now)&&accessSessionValid(next,now)&&
 !!accessSessionPerson(prior,now)&&accessSessionPerson(prior,now)===accessSessionPerson(next,now)&&
 prior.token.split('.')[2]===next.token.split('.')[2]&&next.expiresAt>=prior.expiresAt&&
 (next.expiresAt!==prior.expiresAt||next.token===prior.token);
}
