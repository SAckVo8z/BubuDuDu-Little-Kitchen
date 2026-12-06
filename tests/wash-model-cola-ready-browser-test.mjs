import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const url=process.env.GAME_URL||'http://127.0.0.1:8813/';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:1040,height:500},hasTouch:true});
 p.setDefaultTimeout(14000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
   window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;if(m.error)(window.__errs??=[]).push(m.error);});
  }}};
 });
 await p.route('**/world3d.js',async route=>{
  const r=await route.fetch(),body=await r.text(),headers=r.headers();delete headers['content-length'];
  const probe=`
   const a=actors[local],lift=a.lift;
   if(lift){
    const station=stations3D.get('sink'),basin=station?.washBasin;
    const pw=basin?.children[1]?.position;
    window.__testArt={wash:station?.effects.visible,sponge:!!basin?.getObjectByName('BasinMovingSponge'),plate:!!basin?.getObjectByName('BasinActivePlate'),
    changed:pw?.x,suds:basin?.children.filter(s=>s.name==='BasinPlateFoam').length,shoulders:lift.arms.map(l=>l.arm.position.distanceTo(l.pos)),
    washstand:!!stations3D.get('sink')?.model.getObjectByName('Ceramic_basin_lip')&&!stations3D.get('sink')?.model.getObjectByName('Soft_teal_cabinet_door'),
    cup:!!lift.socket.getObjectByName('CocaColaCup'),tray:!!lift.socket.getObjectByName('MatchingCarryTray'),payload:lift.socket.children[0]?.userData.item,
    socket:lift.socket.position.toArray(),scale:lift.socket.children[0]?.scale.x,
    yaw:a.pivot.rotation.y,deltaY:lift.socket.getWorldPosition(new T.Vector3()).project(camera).y-a.pivot.getWorldPosition(new T.Vector3()).project(camera).y};
   }
  `;
  await route.fulfill({response:r,headers,body:body.replace('renderer.render(scene,camera);',probe+'renderer.render(scene,camera);')});
 });
 const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 await p.goto(url);await p.locator('#solo').tap();await p.locator('#shift').tap();await p.locator('#management').waitFor({state:'hidden'});
 await send('visit',{station:'rack'});await p.waitForFunction(()=>window.__room.hands[0]==='plate');
 await send('visit',{station:'bin'});await p.waitForFunction(()=>window.__room.dirtySink===1&&!window.__room.hands[0]);
 await send('visit',{station:'sink'});await p.waitForFunction(()=>window.__testArt?.wash&&window.__testArt?.sponge&&window.__testArt.suds>=6);
 const w=await p.evaluate(()=>window.__testArt);
 assert(w.plate&&w.washstand);assert(w.shoulders.every(n=>n<1e-7));
 await p.waitForFunction(initial=>Math.abs(window.__testArt.changed-initial)>.015,w.changed);
 await p.addStyleTag({content:'#wok-cutin{display:none!important}'});
 await p.screenshot({path:'test-output/new-3d-dishwash.png'});
 await p.waitForFunction(()=>window.__room.cleanSink===1&&!window.__testArt.wash);
 const cola=p.getByRole('button',{name:'โค้กพร้อมหยิบ'});
 assert.equal(await cola.isVisible(),false);
 await send('visit',{station:'soda'});await p.waitForFunction(()=>!!window.__room.jobs.soda);
 assert.equal(await cola.isVisible(),false);
 await cola.waitFor({state:'visible'});
 await p.screenshot({path:'test-output/cola-pickup-ready.png'});
 await cola.tap();
 await p.waitForFunction(()=>window.__room.hands[0]==='soda'&&window.__testArt.cup&&window.__testArt.payload==='soda');
 await cola.waitFor({state:'hidden'});
 for(const [key,yaw] of [['ArrowDown',0],['ArrowRight',Math.PI/2],['ArrowUp',Math.PI],['ArrowLeft',-Math.PI/2]]){
  await p.keyboard.press('Shift+'+key);
  await p.waitForFunction(yaw=>Math.cos(window.__testArt.yaw-yaw)>.98,yaw);
  const prop=await p.evaluate(()=>window.__testArt);
  assert(prop.tray&&prop.payload==='soda'&&prop.shoulders.every(n=>n<1e-8));assert.deepEqual(prop.socket,[0,.336,.408]);assert.equal(prop.scale,1.10);
 }
 await p.screenshot({path:'test-output/cola-held-visible.png'});
 await send('visit',{station:'bin'});await p.waitForFunction(()=>!window.__room.hands[0]);
 await send('visit',{station:'rack'});await p.waitForFunction(()=>window.__testArt.payload==='plate');
 const dish=await p.evaluate(()=>window.__testArt);
 assert.deepEqual(dish.socket,[0,.336,.408]);assert.equal(dish.scale,1.10);

 assert.deepEqual(await p.evaluate(()=>window.__errs??[]),[]);assert.deepEqual(errors,[]);
 console.log('PASS Chrome: new washstand & single scrub plate, moving sponge and foam with anchored shoulders; cola only clickable when ready, hides when picked up; red 3D cup appears in hand.');
}finally{await browser.close();}
