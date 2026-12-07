import {build} from 'vite';
import {fileURLToPath} from 'node:url';

// Exactly the same self-contained production React region for Pages and GAS HTMLService.
export async function buildReactBundle(){
 const configFile=fileURLToPath(new URL('../../vite.config.mjs',import.meta.url));
 const result=await build({configFile,logLevel:'warn',build:{write:false,emptyOutDir:false}});
 const outputs=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
 if(outputs.length!==1||outputs[0].type!=='chunk'||outputs[0].imports.length||outputs[0].dynamicImports.length)
  throw Error('Expected one self-contained React IIFE');
 const code=outputs[0].code;
 if(!code.includes('WorkPulseReact'))throw Error('React bridge missing from bundle');
 console.log('PERF Vite React bundle bytes: '+Buffer.byteLength(code,'utf8'));
 return code;
}
export function injectReactBundle(html,src){
 const marker='<script type="module"';
 if(html.split(marker).length!==2||!/^[/a-zA-Z0-9_.-]+$/.test(src))throw Error('Invalid React script insertion');
 return html.replace(marker,'<script src="'+src+'"></script>\n  '+marker);
}
