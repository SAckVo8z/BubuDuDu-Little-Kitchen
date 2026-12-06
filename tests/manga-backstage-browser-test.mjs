import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 for(const [width,height] of [[568,320],[844,390],[1440,900]]){
  const p=await browser.newPage({viewport:{width,height},hasTouch:true});p.setDefaultTimeout(13000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8813/');
  await p.locator('#solo').tap();await p.locator('#manga-shift').waitFor({state:'visible'});
  const art=p.locator('.manga-menu-picture');
  const getPosition=()=>art.evaluate(e=>getComputedStyle(e).backgroundPosition);
  const bg=await art.evaluate(e=>getComputedStyle(e).backgroundImage);assert(bg.startsWith('url("data:image/webp'));
  const titles=['Kitchen Shift','The Workshop','Daily Ledger'],paths=['shift','shop','ledger'];const positions=[];
  for(const [i,name] of paths.entries()){
   if(i)await p.locator('#manga-tab-'+name).tap();
   const panel=p.locator('#management [role=tabpanel]:visible');assert.equal(await panel.count(),1);
   assert.equal(await p.locator('.manga-menu-intro h2').textContent(),titles[i]);
   assert.equal(await art.isVisible(),true);positions.push(await getPosition());
   const fits=await p.locator('#management').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;});
   assert(fits,'menu remains inside the viewport');
   if(width===844){
    await p.waitForTimeout(420);
    await p.locator('#management').screenshot({path:'test-output/backstage-'+name+'.png'});
   }
  }
  assert.equal(new Set(positions).size,3);
  await p.locator('#manga-tab-shop').tap();
  await p.locator('#designer summary').tap();
  await p.waitForFunction(()=>document.getElementById('designer').open&&getComputedStyle(document.querySelector('.manga-menu-tabs')).display==='none');
  await p.locator('#designer summary').tap();
  await p.locator('#manga-tab-shift').tap();
  await p.locator('#shift').tap();await p.locator('#management').waitFor({state:'hidden'});
  await p.locator('#shop-sign').tap();
  assert(await p.locator('#manga-tab-shop').isDisabled());
  await p.locator('#manga-tab-ledger').tap();
  assert(await p.locator('#ledger').isVisible());
  await p.locator('#back-to-floor').tap();await p.locator('#management').waitFor({state:'hidden'});
  await p.emulateMedia({reducedMotion:'reduce'});await p.locator('#shop-sign').tap();
  assert.equal(await p.locator('.manga-menu-art').evaluate(e=>e.getAnimations().length),0);
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS',width,height,'three distinct new drawings, menu navigation, shop/placement, shift and reduced motion');
 }
}finally{await browser.close();}
