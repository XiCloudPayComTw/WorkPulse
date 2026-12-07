import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';

export default defineConfig({
 base:'./',
 plugins:[{
  name:'workpulse-production-entry',apply:'serve',
  transformIndexHtml:{order:'pre',handler(html){
   return html.replace('src="./src/app.js"','src="./src/production-entry.js"');
  }}
 }],
 build:{
  lib:{entry:fileURLToPath(new URL('./src/production-entry.js',import.meta.url)),name:'WorkPulseApplication',formats:['iife'],fileName:()=> 'workpulse-app.js'},
  target:'es2020',minify:true,sourcemap:false
 }
});
