import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {chromium} from 'playwright-core';
const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
let browser;
try {
 const [line]=await once(child.stdout,'data');
 const url=process.env.GAME_URL || 'http://127.0.0.1:'+line.toString().match(/port: (\d+)/)[1];
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 const contexts=await Promise.all([320,390,375].map(width=>browser.newContext({viewport:{width,height:800},isMobile:true,hasTouch:true})));
 const [a,b,c]=await Promise.all(contexts.map(ctx=>ctx.newPage()));
 const errors=[];for(const p of [a,b,c]){p.on('pageerror',err=>errors.push(err.message));p.on('response',r=>{if(r.url().includes('/art/')&&r.status()>=400)errors.push('art '+r.status()+' '+r.url());});}
 const button=(p,action)=>p.locator('[data-act="'+action+'"]');
 const wait=(p,id,part)=>p.waitForFunction(([id,part])=>document.getElementById(id)?.textContent.includes(part),[id,part],{timeout:5000});
 const show=async p=>{if(!(await p.locator('#management').isVisible()))await p.locator('#shop-sign').tap();};
 const aim=async(page,x,y)=>{const floor=page.locator('.floor');await floor.scrollIntoViewIfNeeded();await page.waitForTimeout(220);const point=await floor.evaluate((el,[x,y])=>{const r=el.getBoundingClientRect();for(const [dx,dy] of [[0,0],[.35,0],[-.35,0],[0,.35],[0,-.35]]){const [px,py]=el.projectCell(x+dx,y+dy);if(document.elementFromPoint(px+r.x,py+r.y)?.id==='kitchen-3d')return [px+r.x,py+r.y];}throw Error('No exposed floor at '+x+','+y);},[x,y]);await page.touchscreen.tap(...point);};
 const at=async(page,seat,x,y)=>page.waitForFunction(([seat,x,y])=>document.querySelectorAll('.actor')[seat].dataset.cell===x+','+y,[seat,x,y],{timeout:5000});
 const control=(page,id)=>page.locator('[data-input="'+id+'"]').tap();
 await a.goto(url);await a.waitForFunction(()=>document.querySelector('#kitchen-3d')?.dataset.bubu==='loaded'&&document.querySelector('#kitchen-3d')?.dataset.dudu==='loaded',null,{timeout:15000});await a.locator('#create').tap();await wait(a,'room','ห้อง');
 const invite=a.url();await b.goto(invite);await b.locator('#join button').tap();await wait(a,'role','อยู่ครบ');
 await c.goto(invite);await c.locator('#join button').tap();await wait(c,'msg','ครบแล้ว');
 await a.locator('#designer summary').tap();await a.locator('#piece').selectOption('rack');
 await aim(a,3,8);await wait(a,'place-hint','เว้นทางเข้าร้าน');assert(await a.locator('#apply-place').isDisabled());
 await aim(a,4,2);await wait(a,'place-hint','วางที่นี่ได้');await a.locator('#apply-place').tap();
 await b.waitForFunction(()=>document.querySelector('#piece').value!==undefined);
 await a.locator('#designer summary').tap();
 await show(a);await a.locator('#shift').tap();await wait(b,'day','เปิดร้าน');
 const camera=page=>page.locator('.world').getAttribute('data-camera');
 const cell=(page,i)=>page.locator('.actor').nth(i).getAttribute('data-cell');
 await a.keyboard.press('ArrowRight');await a.waitForFunction(()=>document.querySelector('.actor').dataset.cell==='3,3');
 await at(b,0,3,3);
 await b.locator('[data-input=dash]').tap();await b.waitForTimeout(200);assert.equal(await cell(a,1),'5,6');
 await b.keyboard.press('ArrowUp');await b.waitForTimeout(320);
 assert.equal(await cell(a,1),'5,6'); // counter at 5,5
 await aim(b,6,6);
 await a.waitForFunction(()=>document.querySelectorAll('.actor')[1].dataset.cell==='6,6');
 assert.equal(await a.locator('.pad button').count(),2);
 await button(a,'pantry').tap();await wait(b,'carried','ผักดิบ');
 await button(a,'board').tap();await wait(b,'carried','Bubu · มือว่าง');
 await control(a,'action');await a.waitForFunction(()=>document.querySelector('[data-input=action]').dataset.verb==='boardPick');
 await control(a,'action');await wait(b,'carried','ผักซอยแล้ว');
 await button(a,'scoop').tap();await wait(b,'order','ข้าวที่ตักแล้ว 1');await button(a,'rice').tap();await wait(b,'msg','กำลังผัด');await wait(b,'cash','192');await wait(b,'order','พร้อม 1 จาน');
 await b.emulateMedia({reducedMotion:'reduce'});
 await button(a,'soda').tap();await wait(b,'msg','กำลังริน');await wait(b,'cash','189');await wait(b,'order','1 แก้ว');await aim(a,5,3);await at(b,0,5,3);
 assert(await b.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches));
 const guide=async(page,other,seat,x,y,table)=>{
   await aim(page,4,7);await at(other,seat,4,7);await page.keyboard.press('Shift+ArrowDown');await page.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('ต้อนรับ'));await wait(page,'customer','รอรับ');await control(page,'action');
   await wait(other,'customer','เดินตามไปโต๊ะ T'+table);
   await aim(page,x,y);await at(other,seat,x,y);await wait(other,'customer','ข้าวผัด + โซดา T'+table);await page.locator('#order-card').waitFor();
 };
 const firstCam=await camera(a);await guide(b,a,1,2,7,1);assert.equal(await camera(a),firstCam);assert.notEqual(await camera(a),await camera(b));
 await button(b,'rack').tap();await wait(a,'carried','Dudu · จานสะอาด');await button(b,'rice').tap();await wait(a,'carried','Dudu · จานข้าวผัด');await button(b,'soda').tap();await wait(a,'carried','Dudu · ถาดอาหาร');
 await aim(b,2,7);await at(a,1,2,7);await b.keyboard.press('Shift+ArrowLeft');await b.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('เสิร์ฟ'));await control(b,'action');await wait(a,'customer','รอคิดเงิน T1');
 await control(b,'action');await wait(a,'cash','218');await control(b,'action');await wait(a,'carried','Dudu · จานใช้แล้ว');await button(b,'sink').tap();await wait(a,'carried','จาน 6');
 for(const [page,width,height] of [[a,844,390],[b,736,414]]){
   await page.setViewportSize({width,height});
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight));
   const station=await button(page,'serve').boundingBox();assert(station.y+station.height<=height);
 }
 await aim(b,2,6);await at(a,1,2,6);
 await button(a,'pantry').tap();await wait(b,'carried','Bubu · ผักดิบ');
 await button(a,'serve').tap();await wait(b,'carried','ถาด · ผักดิบ');await aim(a,3,3);await at(b,0,3,3);
 await button(b,'serve').tap();await wait(a,'carried','Dudu · ผักดิบ');
 await button(b,'bin').tap();await wait(a,'carried','Dudu · มือว่าง');
 await aim(a,2,3);await at(b,0,2,3);
 const joystick=await a.locator('#stick').boundingBox(),dash=await a.locator('[data-input=dash]').boundingBox();
 const cdp=await contexts[0].newCDPSession(a);
 const thumb={x:joystick.x+joystick.width*.79,y:joystick.y+joystick.height*.5,id:1};
 const finger={x:dash.x+dash.width*.5,y:dash.y+dash.height*.5,id:2};
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumb]});
 await a.waitForFunction(()=>Number(document.querySelector('canvas').dataset.chefPositions.split('|')[0].split(',')[0])>3.60);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumb,finger]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[thumb]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.equal(await a.locator('[data-input=dash]').getAttribute('aria-disabled'),'true');await a.waitForTimeout(260);
 await aim(a,3,4);await at(b,0,3,4);await a.keyboard.press('ArrowRight');await at(b,0,4,4);
 if(process.env.SCENE_SHOT)await a.screenshot({path:process.env.SCENE_SHOT});
 await a.setViewportSize({width:320,height:800});await b.setViewportSize({width:390,height:800});
 await show(b);await button(b,'swap').tap();await b.locator('#back-to-floor').tap();await wait(b,'role','คนทำอาหาร');
 await contexts[1].setOffline(true);
 await b.reload().catch(()=>{});await wait(a,'role','รอเพื่อน');assert(await a.locator('#shift').isDisabled());
 await contexts[1].setOffline(false);await b.goto(invite);await wait(b,'role','คนทำอาหาร');await wait(b,'cash','218');
 await show(a);await a.locator('#shift').tap();await wait(b,'cash','185');
 await b.locator('#slots button').first().tap();await b.locator('#apply-place').tap();await wait(a,'cash','145');
 await a.locator('#item').selectOption('gear');await a.locator('#slots button').nth(1).tap();await a.locator('#apply-place').tap();await wait(b,'cash','85');
 assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await show(a);await a.locator('#shift').tap();await wait(b,'day','เปิดร้าน');
 await guide(a,b,0,2,7,1);await guide(b,a,1,5,7,2);await guide(a,b,0,2,5,3);
 assert.equal(await b.locator('#guests [data-phase=ordered]').count(),3);
 if(process.env.SCENE_SHOT){await a.setViewportSize({width:844,height:390});await a.keyboard.press('ArrowDown');await at(b,0,2,6);await a.waitForTimeout(300);
 for(const [left,right] of [[42,0],[0,42]]){
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left,right,top:0,bottom:16}});
  await a.locator('#order-card').tap();const r=await a.locator('#order-card').boundingBox();assert(r.x>=left&&r.x+r.width<=844-right);
  assert(await a.locator('#order-card').getAttribute('aria-label'));
 }
 await a.screenshot({path:process.env.SCENE_SHOT});
 await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:0,right:0,top:0,bottom:0}});
 await a.setViewportSize({width:320,height:800});}
 await b.waitForFunction(()=>document.querySelector('#guests [data-phase=leaving]')!==null,null,{timeout:46000});
 assert.equal(await a.locator('#cash').innerText(),'85 เหรียญ');
 await aim(a,3,7);await at(b,0,3,7);
 for(let i=0;i<63;i++){await button(b,'soda').tap();await wait(a,'cash',String(85-3*(i+1)));await wait(a,'order','1 แก้ว');await control(b,'action');await wait(b,'carried','Dudu · โซดา');await button(b,'bin').tap();await wait(b,'carried','Dudu · มือว่าง');}
 await wait(b,'warn','เงินติดลบ');await show(a);await a.locator('#shift').tap();await wait(b,'warn','1 วันติด');
 await show(a);await a.locator('#shift').tap();await wait(b,'day','เปิดร้าน');await wait(a,'shift','ปิดร้าน');await a.locator('#management').waitFor({state:'hidden'});await a.locator('#shop-sign').tap();await a.locator('#shift').tap();await wait(b,'day','จบกิจการ');
 assert.deepEqual(errors,[]);console.log('PASS 3 Chrome contexts: invite, full room, touch cooking and serving, reactions, reduced motion, role swap, offline/reconnect, ledger, purchases, negative balance, two-day loss, 320/390px widths, no page errors');
} finally {await browser?.close();child.kill();}
