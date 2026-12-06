import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const base=process.env.GAME_URL||'http://127.0.0.1:8811/';
mkdirSync('test-output',{recursive:true});
try{
 for(const [width,height] of [[1440,900],[844,390],[568,320]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,reducedMotion:'reduce'});
  const bad=[];p.on('pageerror',e=>bad.push(e.message));p.on('response',r=>{if(r.status()>=400&&/\/(cutin|art)\//.test(r.url()))bad.push(r.status()+' '+r.url());});
  await p.goto(base);
  await p.locator('#solo').waitFor();await p.waitForFunction(()=>!document.getElementById('lobby').inert);
  await p.evaluate(()=>Promise.all(['/cutin/dudu-wok-sheet.png?v=poses','/cutin/bubu-wok-art.jpeg'].map(src=>{const img=new Image();img.src=src;return img.decode();})));
  const layout=await p.evaluate(()=>{
   const r=(sel)=>document.querySelector(sel).getBoundingClientRect();
   const poster=r('.lobby-poster'),pad=r('.lobby-order-pad'),join=r('#join button');
   return {width:window.innerWidth,height:window.innerHeight,scrolling:document.documentElement.scrollWidth>window.innerWidth,fit:poster.right<pad.left&&join.right<window.innerWidth&&join.bottom<=window.innerHeight,art:document.querySelectorAll('.lobby-key-art image').length,title:parseFloat(getComputedStyle(document.querySelector('.poster-title h1')).fontSize)};
  });
  assert.equal(layout.scrolling,false,JSON.stringify(layout));assert(layout.fit,JSON.stringify(layout));assert(layout.art>=3);assert(layout.title>=40,JSON.stringify(layout));
  await p.screenshot({path:'test-output/manga-lobby-'+width+'.png'});
  const press=sel=>p.locator(sel)[width<1000?'tap':'click']();
  await press('#chefs .chef-dudu');assert(await p.locator('#chefs input[value=dudu]').isChecked());await press('#solo');await p.waitForURL(/room=/);
  await p.locator('#shift').waitFor();await press('#back-to-lobby');
  await p.locator('#resume-room').waitFor();await press('#resume-room');
  await p.locator('#shift').waitFor();assert.match(await p.locator('#role').textContent(),/Dudu/);
  assert.deepEqual(bad,[]);console.log('PASS',width+'×'+height,'art, layout, character selection, solo and resume');await p.close();
 }
 const a=await browser.newPage({viewport:{width:930,height:440}}),b=await browser.newPage({viewport:{width:930,height:440}});
 await a.goto(base);await a.locator('#create').click();await a.waitForURL(/room=/);
 const code=new URL(a.url()).searchParams.get('room');
 await b.goto(base);await b.locator('#code').fill(code);
 await b.waitForFunction(()=>document.querySelector('input[value="bubu"]').disabled&&document.querySelector('input[value="dudu"]').checked);
 await b.locator('#join button').click();await b.locator('#shift').waitFor();
 await a.waitForFunction(()=>document.querySelector('#role').textContent.includes('อยู่ครบ'));
 console.log('PASS private room creation and join code on the new lobby');
}finally{await browser.close();}
