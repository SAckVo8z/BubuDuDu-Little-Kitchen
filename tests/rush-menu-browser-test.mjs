import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const url=process.env.GAME_URL||'http://127.0.0.1:8813/';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(13000);
 const errors=[],net=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.error)net.push(m.error);}));
 await p.addInitScript(()=>{
  const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
   window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;});
  }}};
 });
 await p.route('**/world3d.js',async route=>{
  const response=await route.fetch(),body=await response.text(),at=" p.name='FoodOnPlate';";
  const headers=response.headers();delete headers['content-length'];delete headers['content-encoding'];
  await route.fulfill({response,headers,body:body+'\nexport {cookedTopping};'});
 });
 await p.goto(url);
 await p.locator('#solo').tap().catch(async e=>{
  throw new Error(JSON.stringify(await p.evaluate(()=>({url:location.href,heading:document.title,body:document.body.innerText.slice(0,200),solo:!!document.querySelector('#solo'),inert:document.querySelector('#lobby')?.inert})))+JSON.stringify(errors),{cause:e});
 });await p.locator('#shift').tap();await p.locator('#management').waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>window.__room.rushMenu),true);
 const art=await p.evaluate(async()=>{
  const {cookedTopping}=await import('/world3d.js');
  const {Group}=await import('/vendor/three.module.js');
  return Object.fromEntries(['beefCurryRice','riceMix','beefVegStir','beefPotatoStir','vegStir'].map(id=>{
   const g=new Group();cookedTopping(g,id);
   const names={};g.traverse(h=>{names[h.name]=(names[h.name]||0)+1;});
   return [id,{variant:g.children[0].userData.art,names}];
  }));
 });
 assert.equal(art.beefCurryRice.names.BraisedBeefChunk,3);
 assert.equal(art.beefCurryRice.names.SteamedRiceMound,1);
 assert.equal(art.riceMix.names.ToastedRiceGrain,35);
 assert.equal(art.riceMix.names.SearedBeefBite,3);
 assert.equal(art.beefVegStir.names.SearedBeefStrip,5);
 assert.equal(art.beefPotatoStir.names.SearedBeefStrip,5);
 assert.equal(art.vegStir.names.BokChoyLeaf,9);
 const send=(type,args={})=>p.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 const wait=(fn,arg)=>p.waitForFunction(fn,arg);
 const visit=async(station,fn,arg)=>{await send('visit',{station});await wait(fn,arg);};
 async function cook(parts,id,mode){
  await visit('riceSupply',()=>window.__room.hands[0]==='raw-grain');
  await visit('scoop',()=>!!window.__room.jobs.scoop);await wait(()=>window.__room.portions>0);
  await visit('scoop',()=>window.__room.hands[0]==='cooked-rice');
  await visit('rice',()=>window.__room.wok.rice&&!window.__room.hands[0]);
  for(const kind of parts){
   await visit(({veg:'pantry',meat:'butcher',potato:'potatoes'})[kind],k=>window.__room.hands[0]==='raw-'+k,kind);
   await visit('board',k=>window.__room.board.item==='raw-'+k,kind);
   await visit('board',k=>window.__room.board.item==='prep-'+k,kind);
   await visit('board',k=>window.__room.hands[0]==='prep-'+k,kind);
   await visit('rice',k=>window.__room.wok.parts.includes(k)&&!window.__room.hands[0],kind);
  }
  if(mode==='curry'){
   const button=p.locator('#wok-modes button[data-mode=curry]');
   await button.tap();await wait(()=>window.__room.wok.mode==='curry');
  }
  await visit('rice',k=>window.__room.wok.ready===k,id);
  await visit('rack',()=>window.__room.hands[0]==='plate');
  await visit('rice',k=>window.__room.hands[0]==='plated-'+k,id);
  await visit('bin',()=>!window.__room.hands[0]);
 }
 await cook(['potato','meat'],'beefCurryRice','curry');
 await cook(['meat','veg','potato'],'riceMix','rice');
 assert.deepEqual(net,[]);assert.deepEqual(errors,[]);
 console.log('PASS Chrome: rice cooker → curry mode → plated curry; four items → plated fried rice; 5 distinct Three.js models validated.');
}finally{await browser.close();}
