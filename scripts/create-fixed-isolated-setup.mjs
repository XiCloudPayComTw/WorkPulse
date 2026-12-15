import {readFile,mkdir,writeFile,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {verifyAcceptanceKit} from '../candidates/migration/verify-acceptance-kit.mjs';
import {createIsolatedSetup} from '../candidates/migration/create-isolated-setup.mjs';
try{
 const [kit,commit,input,out,...rest]=process.argv.slice(2);
 if(!kit||!commit||!input||!out||rest.length)throw Error('usage');
 await verifyAcceptanceKit(kit,commit);
 const file=await lstat(input);if(!file.isFile()||file.size>4096)throw Error('input');
 const cfg=JSON.parse(await readFile(input,'utf8'));if(Object.keys(cfg).sort().join(',')!=='bookIds,owner')throw Error('input');
 const json=async p=>JSON.parse(await readFile(join(kit,p),'utf8'));
 const manifest=await json('manifest.json'),templates={jie:await json('jie/script-properties.template.json'),dian:await json('dian/script-properties.template.json')},books={};
 for(const name of ['jie-journal','jie-attendance','jie-artwork','dian-dispatch'])books[name]=await json('workbooks/'+name+'.json');
 const setup=createIsolatedSetup({templates,books,month:manifest.month,...cfg});
 // Must be a NEW directory outside the repository. Never overwrite existing settings.
 const dest=resolve(out),repo=resolve('.');
 if(dest===repo||dest.startsWith(repo+'/'))throw Error('output-must-be-outside-repository');
 await mkdir(dest,{mode:0o700});
 for(const [company,p] of Object.entries(setup.properties))await writeFile(join(dest,company+'-private-properties.json'),JSON.stringify(p,null,2)+'\n',{mode:0o600,flag:'wx'});
 for(const [name,tabs] of Object.entries(setup.workbooks))await writeFile(join(dest,name+'-initial-rows.json'),JSON.stringify(tabs,null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log('Generated local isolated settings and initial rows. Keep private; no Google changes were made.');
}catch{console.error('Could not generate isolated setup. Use verified kit, exact commit, local input JSON and a NEW private directory outside the repository.');process.exitCode=1;}
