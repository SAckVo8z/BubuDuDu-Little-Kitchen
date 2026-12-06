import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const trace={};
try{
 const pages=await Promise.all([[844,390],[736,414]].map(async([width,height])=>
  (await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true})).newPage()));
 const [a,b]=pages, messages=[[],[]];
 for(const [i,page] of pages.entries()){
  await page.routeWebSocket('**/play',ws=>{
   const server=ws.connectToServer();
   function relay(dest,record){
    let previous=0,sequence=0;
    return data=>{
     const due=Math.max(Date.now()+[25,80,40,105,50][sequence++%5],previous+1);previous=due;
     setTimeout(()=>{try{if(record){const s=JSON.parse(data).state;if(s)messages[i].push(s);}dest.send(data);}catch{}},Math.max(0,due-Date.now()));
    };
   }
   ws.onMessage(relay(server,false));server.onMessage(relay(ws,true));
  });
 }
 await a.goto('http://127.0.0.1:8787/');await a.locator('#create').tap();await a.locator('#room').waitFor();
 await b.goto(a.url());await b.locator('#join button').tap();await a.locator('[data-machine=fries]').tap();await a.locator('#apply-place').tap();await a.locator('#designer').waitFor({state:'attached'});await a.locator('#shift').tap();
 await a.locator('#management').waitFor({state:'hidden'});await b.locator('#management').waitFor({state:'hidden'});
 const cdp=await a.context().newCDPSession(a);
 const state=()=>messages[0].at(-1),pause=ms=>a.waitForTimeout(ms);
 for(const [angle,type,left,right] of [[90,'landscapePrimary',42,0],[270,'landscapeSecondary',0,42]]){
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true,screenOrientation:{angle,type}});
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left,right,top:0,bottom:16}});
  await pause(180);const joy=await a.locator('#stick').boundingBox(),act=await a.locator('[data-input=action]').boundingBox();
  assert(joy.width>=105&&joy.x>=left&&act.x+act.width<=844-right+1);assert(joy.y+joy.height<=390&&act.y+act.height<=390);
  trace[type]={joystick:joy,action:act};
 }
 await Promise.all(pages.map(p=>p.evaluate(()=>{window.framesSeen=[];function sample(t){const c=document.querySelector('#kitchen-3d');if(c?.dataset.chefPositions)window.framesSeen.push([t,...c.dataset.chefPositions.split('|')[0].split(',').map(Number)]);if(window.framesSeen.length<1100)requestAnimationFrame(sample);}requestAnimationFrame(sample);})));
 const joy=await a.locator('#stick').boundingBox(),act=await a.locator('[data-input=action]').boundingBox(),dash=await a.locator('[data-input=dash]').boundingBox();
 const cx=joy.x+joy.width/2,cy=joy.y+joy.height/2;
 const thumb=(dx,dy)=>({id:1,x:cx+dx,y:cy+dy}),finger=rect=>({id:2,x:rect.x+rect.width/2,y:rect.y+rect.height/2});
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 await a.evaluate(()=>{window.touchLog=[];for(const event of ['pointerdown','pointerup','lostpointercapture','pointercancel'])document.addEventListener(event,e=>window.touchLog.push([event,e.pointerId,e.target.id||e.target.dataset.input]),true);});
 await touch('touchStart',[thumb(17.5,10)]);await pause(700);
 const half=state().positions[0];assert(half.wx>2.15&&half.wy>3.10);
 await touch('touchStart',[thumb(17.5,10),finger(act)]);await pause(70);await touch('touchEnd',[finger(act)]);
 await touch('touchMove',[thumb(78,0)]);await pause(340);
 const full=state().positions[0];assert(full.wx>half.wx);
 await touch('touchStart',[thumb(78,0),finger(dash)]);await pause(65);
 await touch('touchEnd',[finger(dash)]);await touch('touchMove',[thumb(-20,0)]);await pause(350);
 await touch('touchCancel',[]);await pause(500);
 const stopped=state().positions[0];await pause(320);assert.deepEqual(state().positions[0],stopped);
 assert.deepEqual(messages[1].at(-1).positions[0],stopped);
 assert(!(await a.locator('#stick').evaluate(el=>el.classList.contains('engaged'))));
 for(const [i,p] of pages.entries()){
  const frames=await p.evaluate(()=>window.framesSeen);
  const distances=frames.slice(1).map((f,j)=>Math.hypot(f[1]-frames[j][1],f[2]-frames[j][2]));
  const moving=distances.filter(dx=>dx>.001);assert(moving.length>12);assert(Math.max(...distances)<1.72);
  trace[i?'remote':'local']={frames:frames.length,moving:moving.length,maxDeltaWorld:Math.max(...distances),path:frames.filter((_,j)=>j%5===0)};
 }
 // The player stays on cell 7,2 while turning between the fryer and the board.
 await a.locator('.spot[data-act=fries]').tap();
 await a.waitForFunction(()=>document.querySelector('.actor').dataset.cell==='7,2');
 for(const [key,name] of [['Shift+ArrowUp','fries'],['Shift+ArrowDown','board']]){
  await a.keyboard.press(key);
  await a.waitForFunction(k=>document.querySelector('[data-input=action]').dataset.target===k,name);
  await b.waitForFunction(dir=>document.querySelector('.actor').dataset.dir===dir,name==='board'?'down':'up');
  assert.equal(await b.locator('.actor').first().getAttribute('data-cell'),'7,2');
 }
 trace.half=half;trace.full=full;trace.stop=stopped;
 await writeFile('test-output/mobile-input-trace.json',JSON.stringify(trace,null,2));
 console.log('PASS: safe-area bounds in both landscape orientations, real touch events, partial diagonal, beyond ring, second finger action/dash, reverse, cancel, both rendered paths under ordered 25–105 ms per-direction jitter.',trace.local.moving,trace.remote.moving,trace.local.maxDeltaWorld,trace.remote.maxDeltaWorld);
}finally{await browser.close();}
