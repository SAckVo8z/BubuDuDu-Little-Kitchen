import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const connections=[];p.on('websocket',s=>connections.push(s.url()));
 const html=await (await p.request.get('http://127.0.0.1:8787/')).text();
 await p.route('http://127.0.0.1:8789/**',route=>new URL(route.request().url()).pathname==='/'?route.fulfill({contentType:'text/html',body:html}):route.fulfill({status:404,body:''}));
 await p.goto('http://127.0.0.1:8789/?room=TESTLINK');await p.locator('#lobby a').waitFor();
 assert.deepEqual(connections,[]);await p.locator('#lobby a').tap();await p.locator('#solo').waitFor();
 assert.equal(new URL(p.url()).port,'8787');await p.waitForFunction(()=>[...document.querySelectorAll('#chefs img')].every(i=>i.complete&&i.naturalWidth));
 await p.screenshot({path:'test-output/chef-selection.png'});
 for(const who of ['bubu','dudu']){
  const q=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  await q.route('**/world3d.js',async r=>{const resp=await r.fetch(),js=await resp.text();assert(js.includes('renderer.render(scene,camera);'));
   await r.fulfill({response:resp,body:js.replace('renderer.render(scene,camera);',`renderer.render(scene,camera);
    window.testChefs=actors.filter(a=>a.pivot.visible).map(a=>({name:a.character,loaded:!!canvas.dataset[a.character+'Drawn'],attached:a.pivot.children.includes(a.rig)&&a.rig.visible}));`)});});
  await q.goto('http://127.0.0.1:8787/');await q.locator('label:has(input[value="'+who+'"])').tap();await q.locator('#solo').tap();await q.locator('#shift').tap();
  const visible=()=>q.waitForFunction(name=>testChefs?.length===1&&testChefs[0].name===name&&testChefs[0].loaded&&testChefs[0].attached,who);
  await visible();await q.reload();await q.locator('#game').waitFor();await visible();
  await q.locator('#shop-sign').tap();await q.locator('#shift').tap();await q.locator('#slots button').nth(2).tap();await q.locator('#rotate-piece').tap();
  assert.match(await q.locator('#place-hint').innerText(),/90°.*40.*170/);
  if(who==='dudu')await q.screenshot({path:'test-output/placement-preview.png'});
  await q.locator('#cancel-place').tap();assert.equal(await q.locator('#cash').innerText(),'170 เหรียญ');await q.close();
 }
 console.log('PASS: incompatible map intercepted before socket opens, local version entry, previews loaded, solo GLB identity and single visible mesh after reload for each chef, shop rotation/price preview and cancel.');
}finally{await browser.close();}
