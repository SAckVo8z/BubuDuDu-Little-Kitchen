import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const url=process.env.GAME_URL||'http://127.0.0.1:8813/';
try{
 const p=await browser.newPage({viewport:{width:1020,height:455}}),q=await browser.newPage({viewport:{width:950,height:420}}),f=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const errors=[];
 for(const tab of [p,q,f]){
  tab.setDefaultTimeout(14000);
  tab.on('pageerror',e=>errors.push(e.message));
  await tab.addInitScript(()=>{
   const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
    window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;if(m.error)(window.__actionErrors??=[]).push(m.error);});
   }}};
  });
 }
 await p.route('**/world3d.js',async route=>{
  const response=await route.fetch(),body=await response.text(),headers=response.headers();delete headers['content-length'];
  const probe=`
   const dispenser=stations3D.get('soda');let cola=null,lid=null;
   dispenser?.model.traverse(n=>{if(n.isMesh&&/coca.cola.front.decal/i.test(n.name))cola=!!n.material.map;if(n.isMesh&&/coca.cola.lid.decal/i.test(n.name))lid=!!n.material.map;});
   window.__facing=Object.fromEntries(actors.map((a,i)=>{
    const work=Object.values(state.jobs).some(job=>job.actor===i),face=a.headTilt;
    return [a.character,{angle:a.pivot.rotation.y,error:Math.abs(Math.atan2(Math.sin(a.direction-a.pivot.rotation.y),Math.cos(a.direction-a.pivot.rotation.y))),walk:now<a.walkUntil||!!a.queue?.length,work,x:a.pivot.position.x,
     pitch:face?.rotation.x??0,yaw:face?.rotation.y??0,roll:face?.rotation.z??0,
     hat:!!face?.getObjectByName('ToqueCrown')}];
   }));
   window.__cola={sign:cola,lid,phase:dispenser?.model.userData.stationPhase};
  `;
  await route.fulfill({response,headers,body:body.replace('renderer.render(scene,camera);',probe+'renderer.render(scene,camera);')});
 });
 await p.goto(url);await p.locator('#create').click();await p.waitForURL(/room=/);
 await q.goto(p.url());await q.locator('#join button').click();
 await p.waitForFunction(()=>window.__room.characters.length===2);
 await p.locator('#shift').click();
 await p.waitForFunction(()=>window.__cola?.sign && window.__cola.lid && Object.values(window.__facing).every(a=>a.hat&&!a.walk&&a.error<.006));
 const base=await p.evaluate(()=>window.__facing);
 for(const a of Object.values(base)){
  assert(Math.abs(a.pitch+16*Math.PI/180)<.001);assert.equal(a.yaw,0);assert.equal(a.roll,0);
 }
 await p.screenshot({path:"test-output/chefs-gentle-tilt.png"});
 await p.keyboard.press('ArrowRight');
 await p.waitForFunction(x=>window.__facing.bubu.x>x+.1&&Math.sin(window.__facing.bubu.angle)>.85&&window.__facing.bubu.yaw===0,base.bubu.x);
 const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 await send('visit',{station:'soda'});
 await p.waitForFunction(()=>window.__facing.bubu.work&&window.__facing.bubu.yaw===0&&window.__cola.phase==='working');
 await p.waitForFunction(()=>window.__room.soda===1&&window.__cola.phase==='ready');
 await p.screenshot({path:'test-output/cola-dispenser-live.png'});
 await send('visit',{station:'soda'});await p.waitForFunction(()=>window.__room.hands[0]==='soda'&&window.__room.soda===0);
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>Object.values(window.__facing).every(a=>Math.abs(a.pitch+16*Math.PI/180)<.001&&a.yaw===0));
 const flatUrl=new URL(url);flatUrl.searchParams.set('renderer','2d');
 await f.goto(flatUrl.href);
 await f.locator('#solo').tap();await f.locator('#shift').tap();await f.locator('#management').waitFor({state:'hidden'});
 assert.match(await f.locator('#fix-soda image').getAttribute('href'),/station-soda\.svg\?v=cola/);
 await f.waitForFunction(()=>document.querySelector('#chef-0 .idle').getAttribute('href').endsWith('bubu-idle.svg'));
 await f.keyboard.press('Shift+ArrowUp');
 await f.waitForFunction(()=>document.querySelector('#chef-0 .idle').getAttribute('href').endsWith('bubu-idle-back.svg'));
 assert.deepEqual(await p.evaluate(()=>window.__actionErrors??[]),[]);assert.deepEqual(errors,[]);
 console.log('PASS: Coca-Cola texture in 3D, 2D artwork, soda production/pickup, natural body steering; the head only tilts up 16 degrees with no camera tracking.');
}finally{await browser.close();}
