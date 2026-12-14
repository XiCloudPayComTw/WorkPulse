// 發布邊界負向測試：錯誤產物應阻擋 CI，而非只產生警告。
import test from 'node:test';
import assert from 'node:assert/strict';
import {BASELINE_SHA256,checkProductionFile,checkProductionDigest,checkLabPackage,releaseBlockers} from '../scripts/artwork-release-policy.mjs';
function lab(employee=false){
 return {'Code.gs':['function doGet(){}','function wpArtworkLabStatus(){}','function wpArtworkLabRead(){}','function wpArtworkLabExecute(){}',employee?'function wpArtworkIntegrationLabValidateBook_(){}\nfunction private_(){wpArtworkIntegrationLabValidateBook_(book,id);}':''].join('\n'),'Index.html':'<script>wpArtworkLabStatus();wpArtworkLabExecute();</script>','appsscript.json':JSON.stringify({timeZone:'Asia/Taipei',runtimeVersion:'V8',oauthScopes:['https://www.googleapis.com/auth/spreadsheets','https://www.googleapis.com/auth/userinfo.email']})};
}
test('正式產物拒絕候選路徑、標記及基準變動',()=>{
 checkProductionFile('src/workpulse-app.js','WorkPulseReact');checkProductionDigest(BASELINE_SHA256);
 for(const p of ['artwork-preview.html','assets/integration-lab/Code.gs','demo-preview/a.js','candidates/permissions/policy.mjs','permission-candidate/policy.js'])assert.throws(()=>checkProductionFile(p,''),/候選路徑/);
 for(const s of ['wpArtworkLabExecute','WORKPULSE_ARTWORK_INTEGRATION_ENABLED','data-demo-artwork-entry','seed-event-1','WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1'])assert.throws(()=>checkProductionFile('index.html',s),/候選標記/);
 assert.throws(()=>checkProductionDigest('bad'),/基準/);
});
test('隔離包精確三檔與公開入口及 OAuth',()=>{
 checkLabPackage(lab());checkLabPackage(lab(true),{employee:true});
 assert.throws(()=>checkLabPackage({...lab(),'extra.gs':''}),/三檔/);
 const a=lab();a['Code.gs']+='\nfunction extra(){}';assert.throws(()=>checkLabPackage(a),/RPC/);
 const b=lab();const m=JSON.parse(b['appsscript.json']);m.oauthScopes.push('https://www.googleapis.com/auth/drive');b['appsscript.json']=JSON.stringify(m);assert.throws(()=>checkLabPackage(b),/OAuth/);
 assert.throws(()=>checkLabPackage(lab(),{employee:true}),/守衛/);
});
test('隔離包拒絕模擬種子與正式入口，人工驗收不由 CI 代替',()=>{
 for(const s of ['seed-event-1','WORKPULSE_UNIFIED_PORTAL','<script src="external.js"></script>']){const a=lab();a['Index.html']+=s;assert.throws(()=>checkLabPackage(a),/混入/);}
 assert.ok(releaseBlockers().length>=7);assert.ok(releaseBlockers().every(b=>b.status==='pending-manual'));
});
