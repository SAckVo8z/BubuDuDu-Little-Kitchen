import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:950,height:448},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(14000);const errors=[],network=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.error)network.push(m.error);}));
 await p.addInitScript(()=>{
  const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
   window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;});
  }}};
 });
 await p.route('**/world3d.js',async route=>{
  const response=await route.fetch(),body=await response.text(),at='renderer.render(scene,camera);';
  assert(body.includes(at));
  const probe=`{
   const a=actors[local],samples=window.__shortArms??={};
   for(const key of ['rice','sink']){
    if(state.jobs[key]?.stage!=='working'||!a?.savedPose)continue;
    const d=samples[key]??={count:0,stretch:0,amplitude:0,extended:false};
    d.count++;
    for(const [arm,rest,rotation] of a.savedPose.slice(0,2)){
     d.stretch=Math.max(d.stretch,arm.position.distanceTo(rest));
     d.amplitude=Math.max(d.amplitude,arm.quaternion.angleTo(rotation));
    }
    d.extended ||= !!a.lift?.sleeves?.visible||!!a.tool?.visible;
   }
  }`;
  await route.fulfill({response,body:body.replace(at,probe+at)});
 });
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:8811/');
 await p.locator('#solo').tap();await p.locator('#shift').tap();await p.locator('#management').waitFor({state:'hidden'});
 const state=()=>p.evaluate(()=>window.__room);
 const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 const move=async(x,y)=>{await send('move',{x,y});await p.waitForFunction(([x,y])=>window.__room?.positions[0].x===x&&window.__room?.positions[0].y===y,[x,y]);};
 const act=p.locator('[data-input=action]');
 await move(3,8);await p.keyboard.press('Shift+ArrowDown');
 await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('ต้อนรับ'));await act.tap();
 await move(2,7);await p.keyboard.press('Shift+ArrowLeft');
 await p.waitForFunction(()=>window.__room.guests.some(g=>g.id===1&&g.phase==='ordered'&&g.dish==='vegStir'));
 const visit=async(station,expr)=>{await send('visit',{station});await p.waitForFunction(expr);};
 await visit('pantry',()=>window.__room.hands[0]==='raw-veg');
 await visit('board',()=>window.__room.board.item==='raw-veg');
 await visit('board',()=>window.__room.board.item==='prep-veg');
 await visit('board',()=>window.__room.hands[0]==='prep-veg');
 await visit('rice',()=>window.__room.wok.parts.includes('veg'));
 await visit('rice',()=>window.__room.wok.ready==='vegStir');
 await visit('rack',()=>window.__room.hands[0]==='plate');
 await visit('rice',()=>window.__room.hands[0]==='plated-vegStir');
 assert.equal((await state()).plates,2);
 await move(2,7);await p.keyboard.press('Shift+ArrowLeft');
 await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('เสิร์ฟอาหาร'));await act.tap();
 await p.waitForFunction(()=>window.__room.guests.some(g=>g.id===1&&g.phase==='bill'&&g.paysAt>g.foodAt));
 const dining=await state(),g=dining.guests.find(g=>g.id===1);
 assert.equal(g.paysAt-g.foodAt,1500);
 assert.equal(dining.sales,0);assert.deepEqual(dining.dirtyTables,[]);
 await p.locator('.guest-hearts[data-guest-id="1"]').waitFor({state:'attached'});
 await p.waitForFunction(()=>window.__room.sales===19&&window.__room.guests.some(g=>g.id===1&&g.phase==='leaving')&&window.__room.dirtyTables.includes(0));
 assert.match(await p.locator('#msg').textContent(),/ลูกค้าจ่ายเงิน \+19/);
 await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('เก็บจาน'));
 await act.tap();await p.waitForFunction(()=>window.__room.hands[0]==='dirty'&&window.__room.dirtyTables.length===0);
 await visit('sink',()=>window.__room.jobs.sink?.actor===0);
 await p.waitForFunction(()=>window.__room.cleanSink===1&&!window.__room.jobs.sink);
 assert.equal((await state()).plates,2);
 await visit('sink',()=>window.__room.hands[0]==='washed-plate');
 assert.equal((await state()).cleanSink,0);assert.equal((await state()).plates,2);
 await visit('rack',()=>window.__room.plates===3&&!window.__room.hands[0]);
 const end=await state();
 assert.equal(end.served,1);assert.equal(end.sales,19);assert.equal(end.plates,end.plateLimit);assert.equal(end.dirtySink+end.cleanSink+end.dirtyTables.length,0);
 const poses=await p.evaluate(()=>window.__shortArms);
 for(const name of ['rice','sink']){
  assert(poses[name]?.count>=2,name+' working animation was sampled');
  assert(poses[name].amplitude>.4,name+' arms still animate');
  assert(poses[name].stretch<.0001,name+' arms remain anchored to shoulders');
  assert.equal(poses[name].extended,false,name+' neither stretched sleeves nor tool visible');
 }
 assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
 console.log('PASS: actual Chrome cook → serve → 1.5s meal → auto-pay once → bus → wash → carry → rack, all three plates accounted for.');
}finally{await browser.close();}
