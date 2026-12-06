import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const base=process.env.GAME_URL||'http://127.0.0.1:8811/';
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 await p.goto(base);await p.waitForFunction(()=>!document.getElementById('lobby').inert);
 const play=p.getByRole('button',{name:'Play Solo'}),host=p.getByRole('button',{name:'Host a Room'});
 await play.waitFor();await host.waitFor();await p.getByRole('button',{name:'Join',exact:true}).waitFor();
 assert.doesNotMatch(await p.locator('#lobby').innerText(),/[\u0E00-\u0E7F]/);
 assert.equal(await p.locator('#code').getAttribute('placeholder'),'8-character code');
 const motion=await p.evaluate(async()=>{
  const selectors=['.lobby-poster','.poster-title','.lobby-art-dudu','.lobby-art-bubu','.lobby-art-flame','.lobby-art-sparks'];
  const transforms=(t)=>selectors.map(sel=>{
   const el=document.querySelector(sel),[a]=el.getAnimations();
   if(!a)return null;
   a.pause();a.currentTime=t;return getComputedStyle(el).transform;
  });
  const a=transforms(1000);await new Promise(requestAnimationFrame);const b=transforms(2650);
  return {count:a.filter(Boolean).length,moves:b.slice(2).filter((m,i)=>m!==a[i+2]).length};
 });
 assert.equal(motion.count,6);assert(motion.moves>=3,'both chefs and cooking effects actually animate');
 const panels=await p.evaluate(()=>{
  const els=[...document.querySelectorAll('.lobby-story-panel'),document.querySelector('.poster-story-open'),document.querySelector('.lobby-order-pad')];
  const del=els.map(el=>parseFloat(getComputedStyle(el).animationDelay));
  const states=[100,530,930,1800].map(ms=>els.map(el=>{
   const [a]=el.getAnimations();a.pause();a.currentTime=ms;return Number(getComputedStyle(el).opacity)>.45;
  }));
  return {del,states};
 });
 assert.deepEqual(panels.del,[.2,.61,1.01,1.01]);
 assert.deepEqual(panels.states,[[false,false,false,false],[true,false,false,false],[true,true,false,false],[true,true,true,true]]);
 assert.match(await p.locator('.poster-bubu').innerText(),/01\s*Bubu preps/);
 assert.match(await p.locator('.poster-dudu').innerText(),/02\s*Dudu cooks/);
 const framing=await p.evaluate(()=>{
  const flame=document.querySelector('.lobby-art-flame'),dudu=document.querySelector('.lobby-art-dudu');
  return {
   titleShine:getComputedStyle(document.querySelector('.poster-title h1 span'),'::after').animationName,
   twinkles:document.querySelectorAll('.poster-title-twinkle').length,
   flameBehind:!!(flame.compareDocumentPosition(dudu)&Node.DOCUMENT_POSITION_FOLLOWING),
   flameY:flame.getBBox().y,
   hats:[...document.querySelectorAll('use[href="#bubu-chef-toque"]')].filter(e=>e.getBBox().height>0).length,
   portraits:document.querySelectorAll('#chefs .chef-poster-portrait').length
  };
 });
 assert.equal(framing.titleShine,'lobby-title-shine');assert.equal(framing.twinkles,2);
 assert(framing.flameBehind&&framing.flameY>=375);
 assert.equal(framing.hats,2);assert.equal(framing.portraits,2);
 await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.lobby-order-pad')).opacity)>.99);
 await p.screenshot({path:'test-output/manga-lobby-english-effects.png'});
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>[...document.querySelectorAll('#lobby .lobby-art-flame,#lobby .lobby-art-sparks,#lobby .lobby-poster')].every(el=>getComputedStyle(el).animationName==='none'));
 await p.locator('#code').fill('NOPE1234');await p.getByRole('button',{name:'Join',exact:true}).tap();
 await p.getByText('Room not found. Check the code.').waitFor();
 console.log('PASS: English lobby and error, manga opening and cooking animations, motion reduction.');
}finally{await browser.close();}
