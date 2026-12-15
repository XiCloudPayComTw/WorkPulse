// Verify exact files and hashes before using the isolated acceptance kit.
import {readFile,readdir,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
export const kitPaths=Object.freeze(['jie/Code.gs','jie/Index.html','jie/appsscript.json','jie/script-properties.template.json','dian/Code.gs','dian/Index.html','dian/appsscript.json','dian/script-properties.template.json','workbooks/jie-journal.json','workbooks/jie-attendance.json','workbooks/jie-artwork.json','workbooks/dian-dispatch.json','實機驗收說明.md'].sort());
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
export async function verifyAcceptanceKit(root,commit){
 if(!sha(commit))throw Error('commit-required');
 root=resolve(root);
 async function walk(dir,prefix=''){
  const list=[];
  for(const name of await readdir(dir)){
   const path=join(dir,name),s=await lstat(path),rel=prefix+name;
   if(s.isSymbolicLink())throw Error('symlink');
   if(s.isDirectory())list.push(...await walk(path,rel+'/'));
   else if(s.isFile()&&s.size<=10*1024*1024)list.push(rel);
   else throw Error('file-type');
  }return list;
 }
 if(!(await lstat(root)).isDirectory())throw Error('kit-directory');
 const files=await walk(root);
 if(JSON.stringify(files.sort())!==JSON.stringify([...kitPaths,'manifest.json'].sort()))throw Error('unexpected-files');
 const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
 if(manifest.version!==1||manifest.kind!=='isolated-acceptance-kit'||manifest.production!==false||manifest.candidateCommit!==commit||!/^\d{4}-(0[1-9]|1[0-2])$/.test(manifest.month)||JSON.stringify(Object.keys(manifest.files||{}).sort())!==JSON.stringify(kitPaths))throw Error('manifest-mismatch');
 for(const p of kitPaths){if(hash(await readFile(join(root,p)))!==manifest.files[p])throw Error('digest-mismatch');}
 const flags={jie:['WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES','WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES','WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES','WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED'],dian:['WP_FIXED_DIAN_LAB_DISPATCH_WRITES']};
 for(const company of ['jie','dian']){
  const p=JSON.parse(await readFile(join(root,company,'script-properties.template.json'),'utf8')),prefix=company==='jie'?'WP_FIXED_LAB_':'WP_FIXED_DIAN_LAB_';
  if(!flags[company].every(k=>p[k]==='false')||p[prefix+'OWNER']!=='<OWNER_GOOGLE_EMAIL>'||p[prefix+'ACCESS_CODE']!=='<NEW_ISOLATED_ACCESS_CODE>'||p[prefix+'SIGNING_KEY']!=='<NEW_ISOLATED_SIGNING_KEY>'||Object.hasOwn(p,'WORKPULSE_SHEET_ID'))throw Error('template-not-isolated');
 }
 return {verified:true,commit,files:kitPaths.length,production:false};
}
