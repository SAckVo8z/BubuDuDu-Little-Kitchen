import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {mkdirSync} from 'node:fs';

mkdirSync('test-output',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const base=process.env.GAME_URL||'http://127.0.0.1:8808/';
 const [a,b]=await Promise.all([0,1].map(()=>browser.newPage({viewport:{width:960,height:440},isMobile:true,hasTouch:true,reducedMotion:'reduce'})));
 const errors=[];
 for(const page of [a,b])page.on('pageerror',e=>errors.push(e.message));
 await a.route('**/world3d.js',async route=>{
  const r=await route.fetch(),body=await r.text(),anchor='renderer.render(scene,camera);';
  assert(body.includes(anchor));
  const snippet=`window.__aprons=Object.fromEntries(actors.map(a=>{
   let meshes=0;const materials=new Set();
   a.rig.traverse(o=>{
    if(o.isMesh&&(/apron/i.test(o.name)||/apron/i.test(o.material?.name))){meshes++;materials.add(o.material?.name);}
   });
   return [a.character,{meshes,materials:[...materials],visible:a.pivot.visible,tile:[a.pivot.position.x,a.pivot.position.z]}];
  }));`;
  await route.fulfill({response:r,body:body.replace(anchor,snippet+anchor)});
 });
 await a.goto(base);await a.locator('#create').tap();await a.waitForURL(/room=/);
 await b.goto(a.url());await b.locator('#join button').tap();
 await a.waitForFunction(()=>document.querySelector('#role').textContent.includes('อยู่ครบ'));
 await a.locator('#shift').tap();
 const hashes={};for(const name of ['bubu','dudu']){
  hashes[name]=createHash('sha256').update(await readFile(new URL('../public/models/'+name+'.glb',import.meta.url))).digest('hex');
 }
 await a.waitForFunction(h=>Object.entries(h).every(([name,hash])=>document.querySelector('#kitchen-3d')?.dataset[name+'Drawn']===hash&&window.__aprons?.[name]?.visible&&window.__aprons[name].meshes>0),hashes,{timeout:20000});
 const start=await a.evaluate(()=>window.__aprons);
 assert.notDeepEqual(start.bubu.materials,start.dudu.materials);
 await a.keyboard.press('ArrowDown');await b.keyboard.press('ArrowRight');
 await a.waitForFunction(before=>Object.keys(before).every(name=>window.__aprons[name].tile.some((v,i)=>v!==before[name].tile[i])&&window.__aprons[name].meshes===before[name].meshes),start);
 await b.keyboard.press('Shift+ArrowDown');
 await a.screenshot({path:'test-output/apron-models.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS both newly exported GLBs rendered their separate aprons and both multiplayer chefs still move.');
}finally{await browser.close();}
