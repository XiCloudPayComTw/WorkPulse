/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Single Jie test deployment, common device/role state, module-local resource adapters.
 */
function doGet(e){
 var view=e&&e.parameter&&e.parameter.view;
 if(view==='journal'||view==='owner-journal'||view==='report'||view==='owner-report')return WP_FIXED_PORTAL_Journal_.page(e);
 if(view==='attendance'||view==='owner-attendance')return WP_FIXED_PORTAL_Attendance_.page(e);
 if(view==='artwork'||view==='owner-artwork')return WP_FIXED_PORTAL_Artwork_.page(e);
 if(view==='owner-journal-audit')return WP_FIXED_PORTAL_Journal_.page({parameter:{view:'owner-audit'}});
 if(view==='owner-attendance-audit')return WP_FIXED_PORTAL_Attendance_.page({parameter:{view:'owner-audit'}});
 return wpFixedPortalBasePage_(e);
}
