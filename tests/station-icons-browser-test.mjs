import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:950,height:448},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(15000);const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
   window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;if(m.error)(window.__serverErrors??=[]).push(m.error);});
  }}};
 });
 await p.route('**/world3d.js',async route=>{
  const r=await route.fetch();
  const body=(await r.text()).replace('renderer.render(scene,camera);','window.__sinkPhysical={stack:!!scene.getObjectByName("WashedPlatesAtSink"),dirty:!!stations3D.get("sink")?.fresh.visible};renderer.render(scene,camera);');
  await route.fulfill({response:r,body});
 });
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:8812/');
 await p.locator('#solo').tap();await p.locator('#shift').tap();await p.locator('#management').waitFor({state:'hidden'});
 const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 const move=async(x,y)=>{await send('move',{x,y});await p.waitForFunction(([x,y])=>window.__room?.positions[0].x===x&&window.__room?.positions[0].y===y,[x,y]);};
 const held=code=>p.waitForFunction(code=>window.__room?.hands[0]===code,code);
 const visit=station=>send('visit',{station});
 const sink=p.locator('.sink-status'),rice=p.locator('.rice-ready-status');
 for(let n=1;n<=3;n++){
  await visit('rack');await held('plate');
  await visit('bin');await p.waitForFunction(n=>window.__room.dirtySink===n&&!window.__room.hands[0],n);
 }
 await move(0,2);await sink.waitFor();
 assert.equal(await sink.locator('.sink-dirty-icons [data-filled=true]').count(),3);
 await sink.tap();await p.waitForFunction(()=>window.__room.jobs.sink?.count===3);
 assert.deepEqual(await p.evaluate(()=>window.__sinkPhysical),{stack:false,dirty:false});
 await p.waitForFunction(()=>window.__room.cleanSink===3);
 assert.equal(await sink.locator('.sink-clean-icons .station-chip:visible').count(),3);
 for(let left=2;left>=0;left--){
  await sink.tap();await held('washed-plate');
  assert.equal(await sink.locator('.sink-clean-icons .station-chip:visible').count(),left);
  assert.equal(await p.evaluate(()=>window.__room.cleanSink),left);
  await visit('rack');await held(null);
 }
 assert.equal(await p.evaluate(()=>window.__room.plates),3);
 assert.equal(await sink.isVisible(),false);
 await visit('riceSupply');await held('raw-grain');
 await visit('scoop');await p.waitForFunction(()=>window.__room.jobs.scoop?.unattended);
 await p.waitForFunction(()=>window.__room.portions===1);
 await rice.waitFor();await rice.tap();await held('cooked-rice');
 assert.equal(await rice.isVisible(),false);
 await visit('bin');await held(null);
 await move(3,8);await p.keyboard.press('Shift+ArrowDown');
 const act=p.locator('[data-input=action]');
 await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('ต้อนรับ'));await act.tap();
 await move(2,7);await p.keyboard.press('Shift+ArrowLeft');await p.locator('#order-card').waitFor();
 const layout=await p.evaluate(()=>{
  const orders=document.getElementById('order-stack').getBoundingClientRect();
  const shop=document.getElementById('shop-sign').getBoundingClientRect();
  return {right:innerWidth-orders.right,shop:shop.left,position:orders.left>shop.right};
 });
 assert(layout.right<=12&&layout.shop<=12&&layout.position);
 assert.deepEqual(errors,[]);assert.deepEqual(await p.evaluate(()=>window.__serverErrors??[]),[]);
 console.log('PASS: 3 sink icons from trash; no 3D side plate; wash, take each icon away, return plates; tap ready rice; top-right orders.');
}finally{await browser.close();}
