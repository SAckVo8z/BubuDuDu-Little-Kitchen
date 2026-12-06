import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {artIcon,available,dishes,matchesDish,orderParts,wokDish,wokModes} from '../public/menu.js';
assert.equal(wokDish(['veg'],'pan'),'vegStir');
assert.equal(wokDish(['meat'],'pan'),'steak');
assert.equal(wokDish(['potato'],'pan'),'wokFries');
assert.equal(wokDish(['veg'],'soup'),'vegSoup');
assert.equal(wokDish(['potato','veg'],'soup'),'vegPotatoSoup');
assert.equal(wokDish(['meat'],'soup'),null);
assert(matchesDish('wokFries','fries'));
assert(!matchesDish('steak','fries'));
assert(available({wok:{mode:'rice'},machines:[]}).includes('fries'));
assert.deepEqual(orderParts('vegSoup'),['veg','soda']);
assert.deepEqual(wokModes(['veg']).map(([id])=>id),['rice','pan','soup']);
assert.equal(new Set(['rice','steak','vegStir','vegSoup','wokFries'].map(artIcon)).size,5);
mkdirSync('test-output',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 await Promise.all([
  ['pantry','veg','pan','vegStir','LeafyStirFry'],
  ['pantry','veg','soup','vegSoup','VegetableSoup'],
  ['butcher','meat','pan','steak','PanSearedSteak'],
  ['potatoes','potato','pan','wokFries','GoldenFries']
 ].map(async ([crate,kind,mode,dish,art])=>{
  const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});p.setDefaultTimeout(16000);
  const errors=[],net=[];let s;
  p.on('pageerror',e=>errors.push(e.message));
  p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)s=m.state;if(m.error)net.push(m.error);}));
  await p.route('**/world3d.js',async route=>{
   const reply=await route.fetch(),code=await reply.text();
   await route.fulfill({response:reply,body:code.replace('renderer.render(scene,camera);',`const handVisual=actors[local]?.lift?.socket.children[0];window.__art={raw:!!handVisual?.getObjectByName('BoneInDrumstick'),cut:!!handVisual?.getObjectByName('CutSteak'),held:handVisual?.getObjectByName('FoodOnPlate')?.userData.art,pan:stations3D.get('rice')?.prepared.children[0]?.userData.art};renderer.render(scene,camera);`)});
  });
  let context='';
  async function wait(f,label){context=label;const end=Date.now()+13000;while(!f(s)){if(Date.now()>end)throw Error(dish+' '+context+' '+net.join(' / ')+' '+JSON.stringify({wok:s?.wok,board:s?.board,hands:s?.hands}));await new Promise(r=>setTimeout(r,25));}}
  await p.goto(process.env.GAME_URL||'http://127.0.0.1:8800/');
  await p.locator('#solo').tap();await p.locator('#shift').tap();await wait(s=>s?.phase==='open','open');
  const spot=k=>p.locator('.spot[data-act='+k+']'),act=p.locator('[data-input=action]'),guide=p.locator('#next-cook');
  await spot(crate).tap();await wait(s=>s.hands[0]==='raw-'+kind,'grab raw');
  if(kind==='meat')await p.waitForFunction(()=>window.__art?.raw);
  await guide.tap();await wait(s=>s.board.item==='raw-'+kind,'raw on board');
  await act.tap();await wait(s=>s.board.item==='prep-'+kind,'cut');
  await act.tap();await wait(s=>s.hands[0]==='prep-'+kind,'grab cut');
  if(kind==='meat')await p.waitForFunction(()=>window.__art?.cut);
  await guide.tap();await wait(s=>s.wok.parts.includes(kind)&&!s.hands[0],'pan loaded');
  const option=p.locator('#wok-modes [data-mode='+mode+']');await option.tap();
  await wait(s=>s.wok.mode===mode,'mode selected');await guide.tap();
  await wait(s=>s.wok.ready===dish,'correct dish');await p.waitForFunction(a=>window.__art?.pan===a,art);
  await p.screenshot({path:'test-output/menu-'+dish+'-pan.png'});
  await spot('rack').tap();await wait(s=>s.hands[0]==='plate','plate');
  await spot('rice').tap();await wait(s=>s.hands[0]==='plated-'+dish,'plated');
  await p.waitForFunction(a=>window.__art?.held===a,art);
  await p.screenshot({path:'test-output/menu-'+dish+'-plated.png'});
  assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
  console.log('PASS',dish,art,'matches the pan and the dish');
  await p.close();
 }));
}finally{await browser.close();}
