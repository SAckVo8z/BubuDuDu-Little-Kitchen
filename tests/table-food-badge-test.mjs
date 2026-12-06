import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 mkdirSync('test-output',{recursive:true});
 const url=process.env.GAME_URL||'http://127.0.0.1:8804/';
 for(const view of ['3d','2d']){
  const p=await browser.newPage({viewport:{width:736,height:414},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(11000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/game.js',async route=>{
   const r=await route.fetch(),source=await r.text();
   assert(source.includes('connect();\n\nfunction react'));
   const exposed="connect();window.__drawBadgeGuests=(guests)=>scene.draw({...snapshot.state,phase:'open',guests},snapshot.seat,snapshot.online,0);\n\nfunction react";
   await route.fulfill({response:r,body:source.replace('connect();\n\nfunction react',exposed)});
  });
  await p.goto(url+(view==='2d'?'?renderer=2d':''));
  await p.locator('#solo').tap();
  await p.locator('#back-to-floor').tap();
  if(view==='3d')await p.waitForFunction(()=>document.querySelector('#kitchen-3d')?.dataset.bubu==='loaded');
  const seated={x:1,y:7,table:0,phase:'ordered',patience:30,clock:0,party:1,count:2};
  const guests=[{...seated,id:1,member:0,chair:0,dish:'steak'},{...seated,id:2,member:1,chair:1,dish:'vegStir'},{...seated,id:3,x:4,y:9,table:null,phase:'waiting',party:2,count:1,queueIndex:1}];
  await p.evaluate(g=>window.__drawBadgeGuests(g),guests);
  const first=p.locator('.table-food-badge[data-guest-id="1"]'),second=p.locator('.table-food-badge[data-guest-id="2"]');
  await first.waitFor();await second.waitFor();
  await p.waitForTimeout(550);
  assert.equal(await p.locator('.table-food-badge:visible').count(),2);
  assert.equal(await first.locator('svg').count(),1);assert.equal(await second.locator('svg').count(),1);
  assert.equal(await first.getAttribute('data-dish'),'steak');assert.equal(await second.getAttribute('data-dish'),'vegStir');
  assert.equal(await first.getAttribute('data-served'),'false');
  const a=await first.boundingBox(),b=await second.boundingBox();
  assert(Math.hypot(a.x-b.x,a.y-b.y)>23,'Badges do not share the same anchor');
  if(view==='3d'){
   const head=await p.locator('.world-cue').first().boundingBox();
   await p.screenshot({path:'test-output/table-food-badges.png'});
   assert(a.x>head.x+12||a.y+a.height/2>head.y+22,'Badge is at the table edge, not on the head anchor');
  }
  await p.evaluate(([a,b,c])=>window.__drawBadgeGuests([{...a,phase:'bill',foodServed:true},b,c]),guests);
  assert.equal(await first.getAttribute('data-served'),'true');assert.equal(await second.getAttribute('data-served'),'false');
  const effect=p.locator('.guest-hearts[data-guest-id="1"]');
  await effect.waitFor({state:'attached'});
  assert.equal(await effect.locator('svg').count(),3);
  assert.equal(await p.locator('.guest-hearts[data-guest-id="2"]').count(),0);
  const waiting=second.locator('progress');
  assert(await waiting.isVisible());
  await p.waitForFunction(()=>[...document.querySelectorAll('.guest-hearts i')].some(i=>Number(getComputedStyle(i).opacity)>.5));
  await p.screenshot({path:'test-output/guest-hearts-'+view+'.png'});
  await effect.waitFor({state:'detached'});
  await p.evaluate(([a,b,c])=>window.__drawBadgeGuests([{...a,phase:'leaving',table:null,mood:'happy'},b,c]),guests);
  await first.waitFor({state:'hidden'});assert(await second.isVisible());
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS',view,'two seat-specific dish SVGs at table; no waiting guest badge; served status changes; paid guest clears only its own badge');
 }
}finally{await browser.close();}
