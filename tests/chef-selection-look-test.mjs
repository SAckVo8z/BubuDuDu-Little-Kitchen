import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:8812/');
 await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.lobby-order-pad')).opacity)>.99);
 const lobby=p.locator('#lobby');
 for(const sel of ['.lobby-art-dudu','.chef-dudu .chef-portrait-art']){
  assert.equal(await p.locator(sel+' image').evaluate(e=>e.parentElement.getAttribute('clip-path')),'url(#lobby-dudu-frame)');
 }
 assert.equal(await p.locator('#lobby-dudu-frame rect').getAttribute('height'),'443');
 async function looksUp(who){
  await p.locator('#chefs .chef-'+who).tap();
  assert.equal(await lobby.getAttribute('data-chef-look'),who);
  assert(await p.locator('#chefs input[value='+who+']').isChecked());
  const paths=await p.locator('.chef-'+who+' .chef-portrait-art').evaluate(el=>{
   const [a]=el.getAnimations();a.pause();
   const sampleTimes=[0,110,280,480,680];
   return {
    duration:a.effect.getTiming().duration,
    name:getComputedStyle(el).animationName,
    matrices:sampleTimes.map(t=>{
     a.currentTime=t;
     return Array.from(new DOMMatrix(getComputedStyle(el).transform).toFloat64Array());
    })
   };
  });
  assert.equal(paths.name,'chef-look-up');
  assert(paths.matrices[2][13]<-4);
  if(who==='dudu'){
   const hero=await p.locator('.lobby-art-dudu').evaluate(el=>{
    const [a]=el.getAnimations();a.pause();a.currentTime=280;
    const matrix=new DOMMatrix(getComputedStyle(el).transform);
    return {up:matrix.f,side:matrix.e};
   });
   assert(hero.up<0 && hero.up>=-3);assert.equal(hero.side,0);
  }
  const other=who==='bubu'?'dudu':'bubu';
  assert.equal(await p.locator('.chef-'+other+' .chef-portrait-art').evaluate(e=>getComputedStyle(e).animationName),'none');
  await p.waitForFunction(()=>!document.getElementById('lobby').hasAttribute('data-chef-look'));
  return paths;
 }
 const bubu=await looksUp('bubu');
 assert.deepEqual(await looksUp('dudu'),bubu);
 assert.deepEqual(await looksUp('dudu'),bubu); // Repeated tap replays the same animation.
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.locator('#chefs .chef-bubu').tap();
 assert.equal(await lobby.getAttribute('data-chef-look'),'bubu');
 assert.equal(await p.locator('.chef-bubu .chef-portrait-art').evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.equal(await p.locator('.chef-bubu .chef-portrait-spark').evaluate(e=>getComputedStyle(e).opacity),'1');
 console.log('PASS Bubu and Dudu look up only when selected; repeated tap replays; reduced motion still shows static sparkle.');
}finally{await browser.close();}
