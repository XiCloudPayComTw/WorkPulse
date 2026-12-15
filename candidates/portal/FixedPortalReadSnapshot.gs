/** Request-local snapshot for explicitly read-only aggregate operations.
 * No cross-RPC cache; all other RPCs use original live services.
 */
var WP_FIXED_PORTAL_READ_SNAPSHOT_=null;
function wpFixedPortalCapture_(){
 var raw=PropertiesService.getScriptProperties().getProperties();
 var values=Object.create(null);
 Object.keys(raw).sort().forEach(function(k){values[k]=raw[k];});
 return {values:values,active:String(Session.getActiveUser().getEmail()||''),effective:String(Session.getEffectiveUser().getEmail()||'')};
}
function wpFixedPortalProperties_(){
 if(!WP_FIXED_PORTAL_READ_SNAPSHOT_)return PropertiesService.getScriptProperties();
 var values=WP_FIXED_PORTAL_READ_SNAPSHOT_.values;
 return {getProperty:function(k){return Object.prototype.hasOwnProperty.call(values,k)?values[k]:null;},
  getProperties:function(){return Object.assign({},values);},
  setProperty:function(){throw Error('唯讀查詢不可寫入設定');},
  setProperties:function(){throw Error('唯讀查詢不可寫入設定');},
  deleteProperty:function(){throw Error('唯讀查詢不可寫入設定');},
  deleteAllProperties:function(){throw Error('唯讀查詢不可寫入設定');}};
}
function wpFixedPortalActiveEmail_(){return WP_FIXED_PORTAL_READ_SNAPSHOT_?WP_FIXED_PORTAL_READ_SNAPSHOT_.active:Session.getActiveUser().getEmail();}
function wpFixedPortalEffectiveEmail_(){return WP_FIXED_PORTAL_READ_SNAPSHOT_?WP_FIXED_PORTAL_READ_SNAPSHOT_.effective:Session.getEffectiveUser().getEmail();}
function wpFixedPortalSnapshotRead_(fn){
 if(WP_FIXED_PORTAL_READ_SNAPSHOT_)throw Error('重複唯讀範圍');
 var before=wpFixedPortalCapture_(),out;
 WP_FIXED_PORTAL_READ_SNAPSHOT_=before;
 try{out=fn();}finally{WP_FIXED_PORTAL_READ_SNAPSHOT_=null;}
 var after=wpFixedPortalCapture_();
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error('查詢期間設定或身分已變更');
 return out;
}
