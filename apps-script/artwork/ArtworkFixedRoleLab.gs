/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Combined fixed-person + artwork isolation only. No production control workbook.
 */
function wpFixedArtworkLabAssert_(){
 wpFixedDeviceContext_();
 if(PropertiesService.getScriptProperties().getProperty('WP_FIXED_LAB_ARTWORK_ENABLED')!=='true')throw Error('美工隔離驗收未啟用');
}
function wpSheet_(book,name){if(book!==true||name!=='MonthIndex')throw Error('隔離範圍不符');return name;}
function wpRows_(sheet){if(sheet!=='MonthIndex')throw Error('隔離範圍不符');return [];}
function wpFieldPause_(){return PropertiesService.getScriptProperties().getProperty('WP_FIXED_LAB_ARTWORK_PAUSED')==='true';}
function doGet(e){
 var view=e&&e.parameter&&e.parameter.view;
 if(view!=='artwork'&&view!=='owner-artwork')return wpFixedLabBasePage_(e);
 wpFixedArtworkLabAssert_();
 if(view==='owner-artwork')wpFixedDeviceOwner_(wpFixedDeviceContext_());
 return HtmlService.createHtmlOutput(WP_FIXED_ARTWORK_HTML.replace('WP_FIXED_ARTWORK_SCOPE_PLACEHOLDER',wpFixedDeviceContext_().scope).replace('WP_FIXED_ARTWORK_OWNER_PLACEHOLDER',view==='owner-artwork'?'true':'false')).setTitle('WorkPulse 固定員工美工隔離驗收');
}
// Exact token passed by transport. null is only an explicitly selected owner route.
function wpFixedLabArtworkStatus(token){
 wpFixedArtworkLabAssert_();
 var r=wpFixedArtworkStatus_('jie',token);
 if(!r.allowed)throw Error('美工未授權');
 return {companyId:'jie',mode:'isolated-lab',scope:r.scope,writesEnabled:r.writesEnabled};
}
function wpFixedLabArtworkRead(token,scope){wpFixedArtworkLabAssert_();return wpFixedArtworkRead_('jie',token,scope);}
function wpFixedLabArtworkExecute(token,scope,input){wpFixedArtworkLabAssert_();return wpFixedArtworkExecute_('jie',token,scope,input);}
