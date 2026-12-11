// 美工整合政策：個人身分與功能讀寫授權分離，預設拒絕；不信任前端角色。
export function resolveArtworkIntegration({identity,enabled,writeEnabled,owner,grants}){
 const denied={allowed:false,writesEnabled:false};
 if(enabled!==true||identity?.allowed!==true||typeof identity.actor!=='string'||!identity.actor||typeof owner!=='string'||!owner)return denied;
 if(identity.actor===owner)return {allowed:true,writesEnabled:writeEnabled===true};
 if(!Array.isArray(grants)||grants.length>100)return denied;
 const seen=new Set();
 // 重複、矛盾或格式錯誤的設定不允許部分生效；編輯必須同時具備瀏覽。
 for(const g of grants){
  if(!g||typeof g!=='object'||Array.isArray(g)||Object.keys(g).sort().join(',')!=='email,read,write'||
    typeof g.email!=='string'||g.email.length>200||g.email!==g.email.trim().toLowerCase()||
    !/^[^@\s]+@[^@\s]+$/.test(g.email)||g.email===owner||seen.has(g.email)||
    typeof g.read!=='boolean'||typeof g.write!=='boolean'||(g.write&&!g.read))return denied;
  seen.add(g.email);
 }
 const grant=grants.find(g=>g.email===identity.actor);
 return grant?.read===true?{allowed:true,writesEnabled:writeEnabled===true&&grant.write===true}:denied;
}
