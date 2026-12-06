import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const art=[];
 for(const [who,viewport] of [['bubu',{width:1024,height:500}],['dudu',{width:844,height:390}]]){
  const p=await browser.newPage({viewport,hasTouch:true,deviceScaleFactor:2});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(13000);
  await p.addInitScript(()=>{
   const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
    window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;if(m.error)(window.__fails??=[]).push(m.error);});
   }}};
  });
  const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8813/');
  await p.locator('#chefs .chef-'+who).tap();await p.locator('#solo').tap();await p.locator('#shift').tap();
  await p.locator('#management').waitFor({state:'hidden'});
  await send('visit',{station:'rack'});await p.waitForFunction(()=>window.__room.hands[0]==='plate');
  await send('visit',{station:'bin'});await p.waitForFunction(()=>window.__room.dirtySink===1&&!window.__room.hands[0]);
  assert.equal(await p.locator('#wok-cutin').isVisible(),false);
  await send('visit',{station:'sink'});
  const banner=p.locator('#wok-cutin[data-mode=wash][data-chef='+who+'][data-art-ready=true]');
  await banner.waitFor();
  assert.match((await banner.innerText()).replace(/\s/g,''),new RegExp(who.toUpperCase()+'DISHSHINE!'));
  assert.equal(await banner.locator('.wok-bubu-art').isVisible(),false);
  const avg=await banner.locator('canvas').evaluate(el=>{
   const rgba=el.getContext('2d').getImageData(218,62,31,23).data;
   let r=0,g=0,b=0,n=0;for(let i=0;i<rgba.length;i+=4)if(rgba[i+3]>190){r+=rgba[i];g+=rgba[i+1];b+=rgba[i+2];n++;}
   return [n,r/n,g/n,b/n];
  });
  assert(avg[0]>200);
  art.push(avg);
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('#wok-cutin')).opacity)>.98);
  const bounds=await banner.boundingBox();assert(bounds.x>=0 && bounds.y+bounds.height<=viewport.height && bounds.width<viewport.width/2);
  await banner.screenshot({path:'test-output/wash-banner-'+who+'.png',animations:'allow'});
  await p.waitForFunction(()=>window.__room.cleanSink===1);
  await p.locator('#wok-cutin').waitFor({state:'hidden'});
  assert.deepEqual(await p.evaluate(()=>window.__fails??[]),[]);assert.deepEqual(errors,[]);
  await p.close();
 }
 assert(art[0][2]>art[1][2]+25&&art[0][3]>art[1][3]+35,'white Bubu and brown Dudu use different wash artwork');
 console.log('PASS: live batch wash triggers a brief DISH SHINE! banner for each chef, with different art, and no change to clean plate count.');
}finally{await browser.close();}
