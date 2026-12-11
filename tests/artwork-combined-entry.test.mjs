// 展示入口僅限明確隔離、潔而樂及桌機；不將 UI 可見性視為授權。
import test from 'node:test';
import assert from 'node:assert/strict';
import {canShowDemoArtwork} from '../demo-preview/artwork-entry.js';
test('合併模擬入口預設拒絕及公司隔離',()=>{
 const allowed={isolated:true,company:'jie',desktop:true,cloud:false};
 assert.equal(canShowDemoArtwork(allowed),true);
 for(const change of [{isolated:false},{company:'dian'},{company:'third'},{company:null},{desktop:false},{cloud:true},{cloud:undefined}])assert.equal(canShowDemoArtwork({...allowed,...change}),false);
});
