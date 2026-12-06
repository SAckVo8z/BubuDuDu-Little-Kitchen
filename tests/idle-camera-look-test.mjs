import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const room=process.env.GAME_URL||'http://127.0.0.1:8803/';
 const p=await browser.newPage({viewport:{width:960,height:440},hasTouch:true,isMobile:true});
 const q=await browser.newPage({viewport:{width:960,height:440},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(18000);q.setDefaultTimeout(18000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));q.on('pageerror',e=>errors.push(e.message));
 await p.route('**/world3d.js',async route=>{
  const response=await route.fetch(),body=await response.text();
  assert(body.includes('renderer.render(scene,camera);'));
  await route.fulfill({response,body:body.replace('renderer.render(scene,camera);',`
   window.__idleLook=Object.fromEntries(actors.map(a=>[a.character,{shown:a.pivot.visible,head:a.idleGlance?.rotation.x,progress:a.stillFor,
   upward:a.idleGlance?new T.Vector3(0,0,1).applyQuaternion(a.idleGlance.getWorldQuaternion(new T.Quaternion())).y:0,
   hasHat:!!a.idleGlance?.getObjectByName('ToqueCrown'),tile:[a.pivot.position.x,a.pivot.position.z],direction:a.direction}]));
   renderer.render(scene,camera);`)});
 });
 await p.goto(room);await p.locator('#create').tap();await p.waitForURL(/room=/);
 await q.goto(p.url());await q.locator('#join button').tap();
 await p.waitForFunction(()=>document.querySelector('#role')?.textContent.includes('อยู่ครบ'));
 await p.locator('#shift').tap();
 await p.waitForFunction(()=>window.__idleLook?.bubu?.hasHat&&window.__idleLook?.dudu?.hasHat);
 const baseline=await p.evaluate(()=>window.__idleLook);
 assert(Math.abs(baseline.bubu.head)<.001);assert(Math.abs(baseline.dudu.head)<.001);
 assert(baseline.bubu.shown&&baseline.dudu.shown);
 await p.waitForFunction(()=>window.__idleLook?.bubu?.upward>.25&&window.__idleLook?.dudu?.upward>.25);
 const glance=await p.evaluate(()=>window.__idleLook);
 for(const chef of ['bubu','dudu']){
  assert(glance[chef].head<-.25);
  assert(glance[chef].progress>=2.85);
  assert.deepEqual(glance[chef].tile,baseline[chef].tile);
  assert.equal(glance[chef].direction,baseline[chef].direction);
 }
 await p.keyboard.press('ArrowRight');
 await p.waitForFunction(x=>window.__idleLook?.bubu?.tile[0]>x+.15,baseline.bubu.tile[0]);
 await p.waitForFunction(()=>Math.abs(window.__idleLook?.bubu?.head)<.03);
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>Object.values(window.__idleLook).every(a=>Math.abs(a.head)<.001&&a.progress===0));
 await p.waitForTimeout(3400);
 assert(await p.evaluate(()=>Object.values(window.__idleLook).every(a=>Math.abs(a.head)<.001&&a.progress===0)));
 assert.deepEqual(errors,[]);
 console.log('PASS: Bubu and Dudu tilt their heads upward after idle, with hats attached; facing and position are unchanged; movement releases the glance and reduced motion disables it.');
}finally{await browser.close();}
