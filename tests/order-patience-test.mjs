import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const url=process.env.GAME_URL||'http://127.0.0.1:8805/';
 const page=await browser.newPage({viewport:{width:736,height:414},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let state;page.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)state=m.state;}));
 await page.route('**/game.js',async route=>{
  const r=await route.fetch(),source=await r.text(),marker='connect();\n\nfunction react';
  assert(source.includes(marker));
  const probe='connect();window.__drawPatience=(guests,opts={})=>render({...snapshot,state:{...snapshot.state,phase:"open",guests,...opts}});window.__movePatience=(x,y)=>send("move",{x,y});\n\nfunction react';
  await route.fulfill({response:r,body:source.replace(marker,probe)});
 });
 await page.goto(url);await page.locator('#solo').tap();await page.locator('#back-to-floor').tap();
 const seat={phase:'ordered',clock:0,count:2};
 const guests=[
  {...seat,id:1,party:1,member:0,chair:0,table:0,x:1,y:7,dish:'rice',patience:75},
  {...seat,id:2,party:1,member:1,chair:1,table:0,x:1,y:7,dish:'beefStew',patience:115},
  {...seat,id:3,party:2,member:0,chair:0,table:1,x:6,y:7,dish:'vegStir',patience:40},
  {...seat,id:4,party:2,member:1,chair:1,table:1,x:6,y:7,dish:'steak',patience:50}
 ];
 const update=(rows,opts={})=>page.evaluate(([g,o])=>window.__drawPatience(g,o),[rows,opts]);
 const card=(id)=>page.locator('.ticket-service-food[data-guest-id="'+id+'"]');
 const bar=(id)=>card(id).locator('[role="progressbar"]');
 await update(guests);assert.equal(await bar(1).getAttribute('aria-valuemax'),'75');assert.equal(await bar(2).getAttribute('aria-valuemax'),'115');
 const before=await page.evaluate(()=>{
  const stack=document.getElementById('order-stack');
  window.__firstTimerCard=stack.firstElementChild;stack.scrollTop=47;return stack.scrollTop;
 });assert(before>0);
 await update(guests.map(g=>g.id===1?{...g,patience:18}:g.id===2?{...g,patience:6}:g));
 assert.equal(await bar(1).getAttribute('aria-valuenow'),'18');assert.equal(await bar(2).getAttribute('aria-valuenow'),'6');
 assert.equal(await card(1).locator('.order-patience').getAttribute('data-urgency'),'soon');
 assert.equal(await card(2).locator('.order-patience').getAttribute('data-urgency'),'urgent');
 assert.deepEqual(await page.evaluate(()=>{const stack=document.getElementById('order-stack');return [stack.firstElementChild===window.__firstTimerCard,stack.scrollTop];}),[true,before]);
 await page.locator('#order-stack').evaluate(el=>el.scrollTop=0);
 mkdirSync('test-output',{recursive:true});await page.screenshot({path:'test-output/order-patience-bars.png'});
 await update(guests.map(g=>g.id===1?{...g,phase:'bill',foodServed:true}:g));
 assert.equal(await bar(1).count(),0);assert.equal(await bar(2).count(),1);
 await update(guests.map(g=>g.id===1?{...g,foodServed:true}:g),{orderFoodOnly:false});
 assert.equal(await bar(1).count(),0);assert.equal(await page.locator('.ticket-service-drink .order-patience').count(),0);
 await update(guests.filter(g=>g.id!==1));assert.equal(await card(1).count(),0);
 // The actual room decrements patience after seating without changing a card node.
 await page.locator('#shop-sign').tap();await page.locator('#shift').tap();
 async function until(ok,label){const end=Date.now()+13000;while(!ok(state)){if(Date.now()>end)throw Error(label);await new Promise(r=>setTimeout(r,22));}}
 await until(s=>s?.phase==='open'&&s.guests.some(g=>g.phase==='waiting'),'shift opened');
 if(await page.locator('#back-to-floor').isVisible())await page.locator('#back-to-floor').tap();
 const move=async(x,y)=>{await page.evaluate(([x,y])=>window.__movePatience(x,y),[x,y]);await until(s=>s.positions[0].x===x&&s.positions[0].y===y,'move');};
 await move(3,8);await page.keyboard.press('Shift+ArrowDown');
 const action=page.locator('[data-input=action]');await page.waitForFunction(()=>document.querySelector('[data-input=action]')?.textContent.includes('ต้อนรับ'));
 await action.tap();await until(s=>s.guests.some(g=>g.phase==='following'),'guest follows');
 await move(2,7);await page.keyboard.press('Shift+ArrowLeft');await until(s=>s.guests.some(g=>g.phase==='ordered'),'guest seated');
 const id=state.guests.find(g=>g.phase==='ordered').id;
 await bar(id).waitFor();const start=Number(await bar(id).getAttribute('aria-valuenow'));assert(start>=73);
 await page.waitForFunction(({id,start})=>Number(document.querySelector('.ticket-service-food[data-guest-id="'+id+'"] [role=progressbar]')?.getAttribute('aria-valuenow'))<start,{id,start});
 assert.deepEqual(errors,[]);
 console.log('PASS: actual server counts down after seating; each guest has correct max/remaining/urgency; tick preserves cards and scroll; no food timer after serving or on drink tickets.');
}finally{await browser.close();}
