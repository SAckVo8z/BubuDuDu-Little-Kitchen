import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(16000);
 let state;const errors=[],net=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)state=m.state;if(m.error)net.push(m.error);}));
 await p.route('**/game.js',async route=>{
  const r=await route.fetch(),source=await r.text(),marker='connect();\n\nfunction react';
  assert(source.includes(marker));
  await route.fulfill({response:r,body:source.replace(marker,'connect();window.__moveMixed=(x,y)=>send("move",{x,y});\n\nfunction react')});
 });
 async function wait(f,label){const end=Date.now()+14000;while(!f(state)){if(Date.now()>end)throw Error(label+' / '+JSON.stringify({net,seat:state?.positions,orders:state?.guests,hands:state?.hands}));await new Promise(r=>setTimeout(r,27));}}
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:8806/');await p.locator('#solo').tap();await p.locator('#shift').tap();await wait(s=>s?.phase==='open','open');
 assert.equal(state.mixedOrders,true);
 const move=async(x,y)=>{await p.evaluate(([x,y])=>window.__moveMixed(x,y),[x,y]);await wait(s=>s.positions[0].x===x&&s.positions[0].y===y,'move to '+x+','+y);};
 const button=p.locator('[data-input="action"]');
 async function seat(id,x,y){
  await move(3,8);await p.keyboard.press('Shift+ArrowDown');
  await p.waitForFunction(id=>document.querySelector('[data-input=action]')?.dataset.target==='guest-'+id,id);
  await button.tap();await wait(s=>s.guests.some(g=>g.id===id&&g.phase==='following'),'guest follows');
  await move(x,y);await p.keyboard.press('Shift+ArrowLeft');await wait(s=>s.guests.some(g=>g.id===id&&g.phase==='ordered'),'seated '+id);
 }
 await seat(1,2,7);await seat(2,7,7);assert.equal(await p.locator('.ticket-service-drink').count(),0);
 await seat(3,2,7);
 const cards=p.locator('.ticket-service-food'),drink=p.locator('.ticket-service-drink');
 assert.equal(await cards.count(),3);assert.equal(await drink.count(),1);
 assert.equal(await drink.getAttribute('data-guest-id'),'3');assert.equal(await drink.getAttribute('data-served'),'false');
 assert.equal(await p.locator('#order-stack .ingredient-chip[data-kind="grain"]').count(),0);
 const tableDrink=p.locator('.table-food-badge[data-guest-id="3"] .table-drink-art');
 await tableDrink.waitFor();assert.equal(await tableDrink.getAttribute('data-served'),'false');
 assert.equal(await p.locator('.table-food-badge[data-guest-id="1"] .table-drink-art:visible').count(),0);
 assert.equal(await p.locator('.table-food-badge[data-guest-id="2"] .table-drink-art:visible').count(),0);
 await move(6,2);await p.keyboard.press('Shift+ArrowUp');
 await p.waitForFunction(()=>{const b=document.querySelector('[data-input=action]');return b?.dataset.target==='soda'&&b?.dataset.verb==='soda';});
 await button.tap();await wait(s=>s.soda===1,'soda ready');
 await p.waitForFunction(()=>document.querySelector('[data-input=action]')?.dataset.verb==='takeDrink');
 await button.tap();await wait(s=>s.hands[0]==='soda','hold soda');
 await move(2,7);await p.keyboard.press('Shift+ArrowLeft');
 await p.waitForFunction(()=>{const b=document.querySelector('[data-input=action]');return b?.dataset.target==='guest-3'&&b?.textContent.includes('โซดา');});
 await button.tap();await wait(s=>s.guests.some(g=>g.id===3&&g.drinkServed),'served soda first');
 const g=state.guests.find(g=>g.id===3);assert.equal(g.phase,'ordered');assert(!g.foodServed);assert.equal(state.served,0);
 assert.equal(await drink.getAttribute('data-served'),'true');
 assert.equal(await tableDrink.getAttribute('data-served'),'true');
 assert.equal(await p.locator('.table-food-badge[data-guest-id="3"]').getAttribute('data-served'),'false');
 assert.equal(await p.locator('.ticket-service-food[data-guest-id="3"]').getAttribute('data-served'),'false');
 assert.equal(await p.locator('.ticket-service-food[data-guest-id="3"] [role="progressbar"]').count(),1);
 assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
 console.log('PASS: actual touch flow – only third guest orders drink, distinct ticket, serve first with both seated at T1, updates only that guest’s drink, food timer still counts.');
}finally{await browser.close();}
