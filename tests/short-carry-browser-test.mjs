import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:1060,height:500}});
 p.setDefaultTimeout(15000);const errors=[],server=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{try{const m=JSON.parse(payload);if(m.error)server.push(m.error);}catch{}}));
 await p.addInitScript(()=>{
  const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
   window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;});
  }}};
 });
 await p.route('**/world3d.js',async route=>{
  const response=await route.fetch(),body=await response.text(),headers=response.headers();
  delete headers['content-length'];
  const probe=`
   const a=actors[local],g=a.lift;
   if(g){
    const point=a.pivot.getWorldPosition(new T.Vector3());point.y+=.66;
    window.__carry={who:a.character,held:a.held,rendered:g.socket.visible,forward:g.socket.position.z,height:g.socket.position.y,scale:g.socket.children[0]?.scale.x,
     oldArms:!!a.rig.getObjectByName('BentForearms'),shoulders:g.arms.map(l=>l.arm.position.distanceTo(l.pos)),pawScale:g.arms.map(l=>l.paw.scale.toArray()),
     yaw:a.pivot.rotation.y,screen:project(point.x,point.y,point.z)};
   }
  `;
  await route.fulfill({response,headers,body:body.replace('renderer.render(scene,camera);',probe+'renderer.render(scene,camera);')});
 });
 const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:8813/');
 await p.locator('#solo').click();await p.locator('#shift').click();await p.locator('#management').waitFor({state:'hidden'});
 const check=async(station,item)=>{
  await send('visit',{station});
  await p.waitForFunction(item=>window.__carry?.held===item&&window.__carry.rendered,item);
  const a=await p.evaluate(()=>window.__carry);
  assert.equal(a.oldArms,false);
  assert(a.shoulders.every(n=>n<1e-8));
  assert(a.pawScale.every(v=>v.every(n=>Math.abs(n-1)<1e-7)));
  assert.equal(a.height,.336);assert.equal(a.forward,.408);assert.equal(a.scale,1.10);
 };
 await check('butcher','raw-meat');
 await send('move',{x:3,y:3});
 await p.waitForFunction(()=>window.__room.positions[0].x===3&&window.__room.positions[0].y===3);
 await p.keyboard.press('Shift+ArrowLeft');await p.waitForFunction(()=>Math.sin(window.__carry.yaw)<-.95);
 const [x,y]=await p.evaluate(()=>window.__carry.screen);
 await p.screenshot({path:'test-output/short-carry-live.png',clip:{x:Math.max(0,x-100),y:Math.max(0,y-93),width:200,height:186}});
 await send('visit',{station:'bin'});await p.waitForFunction(()=>!window.__room.hands[0]);
 await check('rack','plate');
 assert.deepEqual(server,[]);assert.deepEqual(errors,[]);
 console.log('PASS: actual raw meat and plate at apron height with native short paws and unchanged shoulders, while walking and turning.');
}finally{await browser.close();}
