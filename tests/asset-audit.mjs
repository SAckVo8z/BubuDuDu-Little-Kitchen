import assert from 'node:assert/strict';
import {artIcon,customerMenu} from '../public/menu.js';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const server=await readFile(path.join(root,'server.mjs'),'utf8');
function entries(registry){
 const line=server.split('\n').find(x=>x.includes("files['/"+registry+"/'+"));
 assert(line,registry+' routes');
 const names=[...line.slice(line.indexOf('[')+1,line.indexOf(']')).matchAll(/'([^']+)'/g)].map(m=>m[1]);
 return names.map(n=>registry==='models'?n+'.glb':n).sort();
}
for(const folder of ['art','models']){
 const dir=path.join(root,'public',folder),names=entries(folder);
 assert.deepEqual((await readdir(dir)).sort(),names,folder+' folder and route allowlist differ');
 for(const name of names){
  const bytes=await readFile(path.join(dir,name));
  if(folder==='models'){
   assert.equal(bytes.toString('ascii',0,4),'glTF',name);assert.equal(bytes.readUInt32LE(4),2,name);assert.equal(bytes.readUInt32LE(8),bytes.length,name);
  }else assert.match(bytes.toString().slice(0,300),/<svg\b/,name);
 }
 console.log('PASS',folder,names.length,'asset files match runtime routes');
}

const orderable=customerMenu({serviceSplit:true,orderFoodOnly:true,mixedOrders:true,day:3,wok:{mode:'pan'},riceWorkflow:true,machines:['burger','pizza','fries']});
const icons=orderable.map(id=>artIcon(id));
for(const [idx,art] of icons.entries())assert.match(art,/<(?:path|ellipse|rect|circle)\b/,orderable[idx]);
assert.equal(new Set(icons).size,orderable.length,'each distinct dish has distinct artwork');
console.log('PASS',orderable.length,'distinct customer menu icons');
