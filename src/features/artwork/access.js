// 美工候選公司授權：僅接受伺服器提供的身分、名冊及私有設定。
// 所有合資格員工使用相同美工能力，不另設主管、核稿或個別功能角色。
const denied=()=>({allowed:false,actor:null});
const email=(v,domain)=>typeof v==='string'&&v.length<=200&&v===v.trim().toLowerCase()&&v.split('@').length===2&&v.split('@')[1]===domain&&/^[a-z0-9][a-z0-9._+-]{0,63}$/.test(v.split('@')[0]);
const validId=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(v);
const active=v=>v===true||String(v).toLowerCase()==='true';
// 明確綁定現有員工 ID 與個人帳號；缺值、重複、格式錯誤時整份設定拒絕。
// 名冊的既有 Email 可為空，但如已有值，必須與私人綁定一致。
export function resolveArtworkAccess({companyId,unified,enabled,employeeEnabled,domain,ownerEmail,activeEmail,effectiveEmail,members,employees}){
 if(companyId!=='jie'||unified!==true||enabled!==true||typeof domain!=='string'||!email(ownerEmail,domain)||effectiveEmail!==ownerEmail||!email(activeEmail,domain))return denied();
 if(activeEmail===ownerEmail)return {allowed:true,actor:ownerEmail};
 if(employeeEnabled!==true||!Array.isArray(members)||members.length>100||!Array.isArray(employees))return denied();
 const ids=new Set(),emails=new Set();
 for(const m of members){
  if(!m||Object.keys(m).length!==2||!validId(m.employeeId)||!email(m.email,domain)||m.email===ownerEmail||ids.has(m.employeeId)||emails.has(m.email))return denied();
  ids.add(m.employeeId);emails.add(m.email);
 }
 const binding=members.find(m=>m.email===activeEmail);
 if(!binding)return denied();
 const matching=employees.filter(r=>r&&String(r.employeeId)===binding.employeeId);
 if(matching.length!==1)return denied();
 const row=matching[0],rosterEmail=String(row.email??'').trim().toLowerCase();
 if(!active(row.active)||row.role!=='staff'||(rosterEmail&&rosterEmail!==activeEmail))return denied();
 // 同一帳號在其他名冊列出現也拒絕，避免身分有歧義。
 if(employees.some(r=>r&&String(r.employeeId)!==binding.employeeId&&String(r.email??'').trim().toLowerCase()===activeEmail))return denied();
 return {allowed:true,actor:activeEmail};
}
// 入口能力不回傳 Email、員工 ID、名冊、工作簿 ID 或任何憑證。
export function artworkEntryCapability(access){
 return {companyId:'jie',activation:'candidate',allowed:access?.allowed===true};
}
