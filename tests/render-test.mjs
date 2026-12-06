import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
 const pages=await Promise.all([[844,390],[736,414]].map(([width,height])=>browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true})));
 const [a,b]=pages,errors=[];
 for(const p of pages){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(/\/(art|models|vendor)\//.test(r.url())&&r.status()>=400)errors.push(r.url());});}
 await a.goto('http://127.0.0.1:8787/');await a.locator('#create').tap();await a.locator('#room').waitFor();
 await b.goto(a.url());await b.locator('#join button').tap();await a.waitForFunction(()=>document.querySelector('#role').textContent.includes('อยู่ครบ'));
 await a.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.counterLinks).rack.includes('e'));
 const links=async p=>p.locator('canvas').evaluate(c=>JSON.parse(c.dataset.counterLinks));
 assert.equal((await links(a)).rack,'ew');assert.deepEqual(await links(a),await links(b));
 if(process.env.COUNTER_SHOTS){
  await a.locator('#back-to-floor').tap();await a.screenshot({path:'test-output/counter-connected.png'});
  await a.locator('#shop-sign').tap();await a.locator('#designer summary').tap();await a.locator('#piece').selectOption('rack');
  const pt=await a.locator('.floor').evaluate(el=>{const r=el.getBoundingClientRect(),[x,y]=el.projectCell(4,2);return [r.x+x,r.y+y];});
  await a.touchscreen.tap(...pt);await a.locator('#apply-place').tap();
  for(const p of pages)await p.waitForFunction(()=>JSON.parse(document.querySelector('canvas').dataset.counterLinks).rack==='');
  assert.deepEqual(await links(a),await links(b));assert(!(await links(a)).rice.includes('w'));
  await a.locator('#designer summary').tap();await a.locator('#back-to-floor').tap();
  await a.screenshot({path:'test-output/counter-separated.png'});await a.locator('#shop-sign').tap();
 }
 await a.locator('#shift').tap();
 for(const p of pages){
  await p.waitForFunction(()=>{const c=document.querySelector('#kitchen-3d');return c.dataset.bubu==='loaded'&&c.dataset.dudu==='loaded'&&c.dataset.fixtures?.includes('table-two-seat')&&!c.dataset.assetError;},null,{timeout:15000});
  await p.locator('#management').waitFor({state:'hidden',timeout:5000});
  assert(await p.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth));
 }
 for(const p of pages)for(const who of ['bubu','dudu']){
  const expected=createHash('sha256').update(await readFile(new URL('../public/models/'+who+'.glb',import.meta.url))).digest('hex');
  await p.waitForFunction(([name,hash])=>document.querySelector('canvas').dataset[name+'Drawn']===hash,[who,expected]);
  console.log('Drawn mesh',who,expected);
 }
 console.log('Model requests',await a.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).map(r=>r.name)));
 console.log('GLB and WebGL',await a.locator('canvas').evaluate(c=>({bubu:c.dataset.bubu,dudu:c.dataset.dudu,fixtures:c.dataset.fixtures,context:c.getContext('webgl2').getParameter(7938)})));
 const move=async(p,x,y,seat)=>{
  const coord=await p.locator('.floor').evaluate((el,[x,y])=>{const [px,py]=el.projectCell(x,y),r=el.getBoundingClientRect();return [r.x+px,r.y+py];},[x,y]);
  await p.touchscreen.tap(...coord);await a.waitForFunction(([i,cell])=>document.querySelectorAll('.actor')[i].dataset.cell===cell,[seat,x+','+y],{timeout:5000});
 };
 await move(a,2,6,0);await move(b,5,6,1);
 await a.keyboard.press('ArrowDown');await b.keyboard.press('ArrowDown');
 await a.waitForFunction(()=>[...document.querySelectorAll('.actor')].every(g=>g.dataset.dir==='down'));
 await a.waitForTimeout(320);if(process.env.SHOT)await a.screenshot({path:process.env.SHOT});
 await move(a,2,6,0);await move(b,5,6,1);await a.keyboard.press('Shift+ArrowLeft');await b.keyboard.press('Shift+ArrowRight');
 await a.waitForFunction(()=>document.querySelectorAll('.actor')[0].dataset.dir==='left'&&document.querySelectorAll('.actor')[1].dataset.dir==='right');
 await a.waitForTimeout(320);if(process.env.SIDE_SHOT)await a.screenshot({path:process.env.SIDE_SHOT});
 if(process.env.QUARTER_SHOT){
  await Promise.all(pages.map(async(p,i)=>{
   const cdp=await p.context().newCDPSession(p),r=await p.locator('#stick').boundingBox();
   const touch={x:r.x+r.width/2+(i?-15:15),y:r.y+r.height/2+15,id:1};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
   await p.waitForTimeout(120);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }));
  await a.waitForTimeout(400);await a.screenshot({path:process.env.QUARTER_SHOT});
 }
 if(process.env.CAMERA_CHECK){
  const center=async p=>(await p.locator('canvas').getAttribute('data-camera')).split(',').map(Number);
  for(const p of pages){
   const pitch=await p.locator('.floor').evaluate(floor=>{
    const c=floor.projectCell(3,3),east=floor.projectCell(4,3),south=floor.projectCell(3,4);
    if(Math.abs(east[1]-c[1])>.01||Math.abs(south[0]-c[0])>.01||east[0]<=c[0]||south[1]<=c[1])throw Error('Screen axes rotated');
    return Math.asin((south[1]-c[1])*1.72/(east[0]-c[0]))*180/Math.PI;
   });assert(Math.abs(pitch-57)<.02);
  }
  await a.waitForTimeout(900);
  const stationaryPeer=await center(b),start=await center(a);
  await a.evaluate(()=>{window.panTrace=[];function tick(){window.panTrace.push(document.querySelector('canvas').dataset.camera.split(',').map(Number));if(window.panTrace.length<600)requestAnimationFrame(tick);}requestAnimationFrame(tick);});
  await move(a,8,6,0);await a.keyboard.press('Shift+ArrowRight');await a.locator('[data-input=dash]').tap();
  await a.waitForFunction(()=>document.querySelector('.actor').dataset.cell==='10,6');
  await a.waitForTimeout(1100);
  const east=await center(a);assert(east[0]>start[0]+1);assert.deepEqual(await center(b),stationaryPeer);
  const maxPan=await a.evaluate(()=>Math.max(...window.panTrace.slice(1).map((v,i)=>Math.hypot(v[0]-window.panTrace[i][0],v[1]-window.panTrace[i][1]))));assert(maxPan>0&&maxPan<.35);
  await a.keyboard.press('Shift+ArrowLeft');await a.waitForTimeout(350);assert(Math.abs((await center(a))[0]-east[0])<.03);
  await move(a,5,8,0);await a.waitForTimeout(700);await a.screenshot({path:'test-output/high-camera-door.png'});
  console.log('PASS: 57 degree pitch on both screens, aligned grid edges, eastward follow, independent peer camera, fixed heading, bounded Dash pan. Largest frame displacement',maxPan.toFixed(3));
 }
 if(process.env.WIDE_SHOT){await a.setViewportSize({width:1330,height:420});await a.waitForTimeout(450);await a.screenshot({path:process.env.WIDE_SHOT});}
 assert.deepEqual(errors,[]);console.log('PASS: two actual 3D clients, assets, landscape, movement, overlays, canvas WebGL2, no asset errors');
}finally{await browser.close();}
