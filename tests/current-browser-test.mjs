import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
import {readdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
let browser;
try{
 const [line]=await once(child.stdout,'data'),url='http://127.0.0.1:'+line.toString().match(/port: (\d+)/)[1];
 for(const kind of ['art','models']){
  const names=await readdir(new URL('public/'+kind+'/',root));
  await Promise.all(names.map(async n=>{const r=await fetch(url+'/'+kind+'/'+encodeURIComponent(n));assert(r.ok,n+': '+r.status);await r.arrayBuffer();}));
 }
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 for(const [renderer,character] of [['3d','bubu'],['2d','dudu']]){
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});p.setDefaultTimeout(13000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(/\/(art|models|vendor)\//.test(r.url())&&r.status()>=400)errors.push(r.url());});
  await p.goto(url+'/?renderer='+renderer);
  await p.locator('label:has(input[value='+character+'])').tap();await p.locator('#solo').tap();await p.locator('#shift').tap();
  if(renderer==='3d')await p.waitForFunction(()=>{const d=document.querySelector('#kitchen-3d')?.dataset;return d?.bubu==='loaded'&&d.dudu==='loaded'&&d.fixtures?.includes('table-two-seat')&&!d.assetError;});
  else await p.locator('#map:visible').waitFor();
  assert.equal(await p.locator('.spot[data-act^=prepTable]:visible').count(),3);
  assert.deepEqual(errors,[]);await p.close();
 }
 console.log('PASS: all public assets respond; 3D and 2D both start a shift without asset errors.');
}finally{await browser?.close();child.kill();}
