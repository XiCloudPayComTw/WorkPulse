import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';

test('browser smoke inline scripts compile after template escaping and retain date format checks',()=>{
 const source=readFileSync(new URL('../scripts/browser-smoke.mjs',import.meta.url),'utf8');
 for(const name of ['bootstrap','probe']){
  const start=source.indexOf('const '+name+'=`<script>');
  assert.ok(start>=0,'missing '+name);
  const end=source.indexOf('</script>`;',start);
  assert.ok(end>start,'missing script end');
  const literal=source.slice(start+('const '+name+'=').length,end+'</script>`'.length);
  assert.ok(!literal.includes('${'),'inline test script must be a static template');
  const markup=runInNewContext(literal);
  const code=markup.slice('<script>'.length,-'</script>'.length);
  assert.doesNotThrow(()=>new Script(code,{filename:name+'.js'}));
  if(name==='probe'){
   const expression=code.match(/const headerCheck=!!date&&!!person&&(.+?)\.test\(date\.textContent\)/)?.[1];
   assert.ok(expression,'missing date format assertion');
   const format=runInNewContext(expression);
   assert.equal(format.test('2026/12/07 · 週一'),true);
   assert.equal(format.test('2026/12/07 · 週日'),true);
   for(const invalid of ['2026/1/07 · 週一','2026-12-07 · 週一','2026/12/07\n· 週一','2026/12/07 · 週X','dddd/dd/dd · 週一'])assert.equal(format.test(invalid),false);
  }
 }
});
