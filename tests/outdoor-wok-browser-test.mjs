import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {mkdirSync} from 'node:fs';
mkdirSync('test-output',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:960,height:440},hasTouch:true,isMobile:true});p.setDefaultTimeout(16000);
 let s;const errors=[],net=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('websocket',w=>w.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)s=m.state;if(m.error)net.push(m.error);}));
 await p.route('**/game.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text()).replace('connect();\n\nfunction react','connect();window.__move=(x,y)=>send("move",{x,y});\n\nfunction react')});});
 await p.route('**/world3d.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text()).replace('renderer.render(scene,camera);',`
 const a=actors[local], item=a?.lift?.socket.children[0];
 window.__art={inHand:item?.getObjectByName('FoodOnPlate')?.userData.art,pan:stations3D.get('rice')?.prepared.children[0]?.userData.art,
 cover:[...faded].filter(([mesh])=>mesh.material.opacity<.48).length,street:outdoor.children.length,prance:Math.abs(a.rig.rotation.z)};
 window.__prance=Math.max(window.__prance||0,window.__art.prance);
 renderer.render(scene,camera);`)});});
 async function wait(f,label){const end=Date.now()+14500;while(!f(s)){if(Date.now()>end)throw Error(label+' / '+net.join(' | ')+' / '+JSON.stringify({guests:s?.guests,wok:s?.wok,hands:s?.hands,p:s?.positions}));await new Promise(r=>setTimeout(r,22));}}
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:8801/');
 await p.locator('#solo').tap();await p.locator('#shift').tap();
 await wait(s=>s?.phase==='open'&&s.guests.length>=3,'queued outside');
 assert(s.guests.every(g=>g.y===9&&g.phase==='waiting'));
 const spot=k=>p.locator('.spot[data-act='+k+']'),act=p.locator('[data-input=action]'),guide=p.locator('#next-cook');
 for(const [k,crate] of [['veg','pantry'],['meat','butcher']]){
  await spot(crate).tap();await wait(s=>s.hands[0]==='raw-'+k,'raw');
  await guide.tap();await wait(s=>s.board.item==='raw-'+k,'board');
  await act.tap();await wait(s=>s.board.item==='prep-'+k,'cut');
  await act.tap();await wait(s=>s.hands[0]==='prep-'+k,'picked cut');
  await guide.tap();await wait(s=>s.wok.parts.includes(k)&&!s.hands[0],'loaded');
  await p.locator('.wok-parts-cue [data-kind='+k+'][data-active=true]').waitFor();
 }
 assert.equal(await p.locator('.wok-parts-cue [data-active=true]').count(),2);
 assert.equal(await p.locator('.wok-parts-cue [data-active=false]').count(),1);
 assert.equal(s.wok.mode,'pan');
 await p.screenshot({path:'test-output/two-ingredient-popups.png'});
 await guide.tap();await wait(s=>s.wok.ready==='beefVegStir','mixed dry stir fry');
 await p.waitForFunction(()=>window.__art?.pan==='BeefVegetablePieces');
 await spot('rack').tap();await wait(s=>s.hands[0]==='plate','pick plate');
 await spot('rice').tap();await wait(s=>s.hands[0]==='plated-beefVegStir','plate order-free');
 await p.waitForFunction(()=>window.__art?.inHand==='BeefVegetablePieces');
 await p.evaluate(()=>window.__move(1,2));await wait(s=>s.positions[0].x===1&&s.positions[0].y===2,'by low table');
 await p.keyboard.press('Shift+ArrowDown');
 await p.waitForFunction(()=>window.__art?.cover>0);
 assert(await p.evaluate(()=>window.__prance>.03),'prance never occurred');
 await p.screenshot({path:'test-output/mixed-beef-held.png'});
 await p.evaluate(()=>window.__move(3,8));await wait(s=>s.positions[0].x===3&&s.positions[0].y===8,'arrived at front door');
 await p.keyboard.press('Shift+ArrowDown');await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('ต้อนรับ'));
 await p.waitForTimeout(440);assert(await p.evaluate(()=>window.__art?.street>20));
 await p.screenshot({path:'test-output/sidewalk-customer-line.png'});
 const ready=s.guests.filter(g=>g.phase==='waiting').sort((a,b)=>a.id-b.id)[0].id;
 await act.tap();await wait(s=>s.guests.some(g=>g.id===ready&&g.phase==='following'),'first guest admitted');
 await p.evaluate(()=>window.__move(2,7));await wait(s=>s.positions[0].x===2&&s.positions[0].y===7,'by table');
 await p.keyboard.press('Shift+ArrowLeft');
 await wait(s=>s.guests.some(g=>g.id===ready&&g.phase==='ordered'),'guest seated');
 assert(s.guests.filter(g=>g.phase==='waiting').every(g=>g.y===9));
 assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
 console.log('PASS: actual touch shows two staged icons, dry beef + vegetables plated before a bill, carry cover fades, chefs prance, first customer enters from the visible sidewalk and sits while others wait outside.');
}finally{await browser.close();}
