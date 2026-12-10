import test from 'node:test';
import assert from 'node:assert/strict';
import {desktopTimingReady} from '../scripts/performance/browser-timing.mjs';
function fixture(markers,{busy=false,active='insights',shell=true}={}){
 const page={querySelector:s=>markers.has(s)?{}:null,getAttribute:()=>busy?'true':'false'};
 return {querySelector:s=>s==='#page-content'?page:s==='.nav-list [aria-current=page]'?{dataset:{view:active}}:shell?{}:null};
}
const report='[data-react-report=true]',filters='[data-react-report-filters=true]',obsolete='[data-react-overview=true],[data-wp-workspace-tabs]';
test('real-clock desktop legacy overview and insights require the actual statistics page',()=>{
 for(const route of ['overview','insights']){
  assert.equal(desktopTimingReady(fixture(new Set([report,filters])),route),true);
  for(const markers of [[report],[filters],[obsolete],[report,filters,obsolete]])assert.equal(desktopTimingReady(fixture(new Set(markers)),route),false);
  assert.equal(desktopTimingReady(fixture(new Set([report,filters]),{active:'overview'}),route),false);
  assert.equal(desktopTimingReady(fixture(new Set([report,filters]),{busy:true}),route),false);
  assert.equal(desktopTimingReady(fixture(new Set([report,filters]),{shell:false}),route),false);
 }
});
test('real-clock readiness still requires every other original page-specific marker',()=>{
 const routes={attendance:'[data-react-attendance=true] .att-editor-fields',entry:'[data-react-journal=true] .task-card',history:'[data-react-history=true]',settings:'[data-react-settings=true]'};
 for(const [route,marker] of Object.entries(routes)){
  assert.equal(desktopTimingReady(fixture(new Set([marker])),route),true);
  assert.equal(desktopTimingReady(fixture(new Set([report,filters])),route),false);
  assert.equal(desktopTimingReady(fixture(new Set([marker]),{busy:true}),route),false);
 }
 assert.equal(desktopTimingReady(fixture(new Set()),'unknown'),false);
});
