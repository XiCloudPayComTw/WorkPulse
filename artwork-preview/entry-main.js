// 公司入口驗收：與 GAS 共用同一純授權規則，但所有帳號及設定均為虛構。
// 只有使用者選擇進入且模擬能力確認後才開啟美工 HTML，不預載工作區。
import {resolveArtworkAccess,artworkEntryCapability} from '../src/features/artwork/access.js';
const $=id=>document.getElementById(id);
const members=[{employeeId:'staff-a',email:'a@example.test'},{employeeId:'staff-b',email:'b@example.test'}];
const employees=[{employeeId:'staff-a',role:'staff',active:true,email:''},{employeeId:'staff-b',role:'staff',active:false,email:''}];
let capability;
function update(){
 const companyId=$('company').value,activeEmail=$('identity').value;
 capability=artworkEntryCapability(resolveArtworkAccess({companyId,unified:true,enabled:$('enabled').checked,employeeEnabled:$('employees').checked,domain:'example.test',ownerEmail:'owner@example.test',activeEmail,effectiveEmail:'owner@example.test',members,employees}));
 $('status').textContent=capability.allowed?'模擬授權通過・可進入潔而樂美工':'未取得美工授權';
 $('enter').disabled=!capability.allowed;
 document.body.dataset.entryAllowed=String(capability.allowed);
}
for(const id of ['company','identity','enabled','employees'])$(id).addEventListener('change',update);
$('enter').addEventListener('click',()=>{update();if(capability.allowed)location.href='./artwork-preview.html';});
update();
