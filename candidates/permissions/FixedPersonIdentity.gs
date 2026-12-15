/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Private bridge to the original shared-code verifier. Not part of any GAS deployment.
 * Historical v2 regression adapter only; NEVER use for new role permissions.
 */
function wpLegacyFixedPersonPermissionIdentity_(token){
 if(!wpUnified_())throw Error('固定員工權限尚未授權');
 // wpCodeSessionVerify_ checks HMAC, expiry, shared-code mode and effective owner.
 var session=wpCodeSessionVerify_(token);
 if(!session.personId)throw Error('尚未固定員工身分');
 var ids=wsPeople_(wsBook_(),false).map(function(p){return p.id;});
 if(ids.indexOf(session.personId)===-1)throw Error('固定員工不存在或已停用');
 return {companyId:'jie',employeeId:session.personId,activeEmployeeIds:ids};
}

// G: new role permissions require owner-approved v3 device credentials; no v2 fallback.
function wpFixedPersonPermissionIdentity_(token){
 return wpFixedDeviceIdentity_(token);
}
