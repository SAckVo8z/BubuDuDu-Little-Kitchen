import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 for(const [width,height] of [[568,320],[667,375],[844,390],[1024,768],[1440,900]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:8807/');await page.locator('#solo').tap();await page.locator('#shift').tap();
  await page.locator('#management').waitFor({state:'hidden'});
  const layout=await page.evaluate(()=>{
   const e=document.getElementById('wok-cutin');
   e.hidden=false;e.dataset.chef='dudu';e.querySelector('.wok-manga-title small').textContent='DUDU';
   const rect=e.getBoundingClientRect(),ctl=document.querySelector('#stick').getBoundingClientRect();
   return {width:rect.width,height:rect.height,top:rect.top,right:rect.right,left:rect.left,bottom:rect.bottom,controlTop:ctl.top,capture:getComputedStyle(e).pointerEvents};
  });
  assert(layout.width>=140&&layout.width<=290,JSON.stringify(layout));
  assert(layout.top>=110&&layout.left>=0&&layout.right<=width,JSON.stringify(layout));
  assert(layout.bottom<layout.controlTop,JSON.stringify(layout));assert.equal(layout.capture,'none');
  console.log('PASS',width+'×'+height,'banner',Math.round(layout.width)+'×'+Math.round(layout.height),'clear of controls');
  await page.close();
 }
}finally{await browser.close();}
