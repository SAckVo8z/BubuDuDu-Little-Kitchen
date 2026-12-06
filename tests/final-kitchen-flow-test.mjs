import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {mkdirSync} from 'node:fs';
mkdirSync('test-output',{recursive:true});
const url=process.env.GAME_URL||'http://127.0.0.1:8803/';
const wsURL=url.replace('http:','ws:').replace(/\/$/,'')+'/play';
const wait=async(f,label,details)=>{const end=Date.now()+13000;while(!f()){if(Date.now()>end)throw Error(label+' '+JSON.stringify(details()));await sleep(22);}};
async function wireTest(){
 const ws=new WebSocket(wsURL);await once(ws,'open');let s;
 const errors=[];ws.on('message',raw=>{const m=JSON.parse(raw);if(m.state)s=m.state;if(m.error)errors.push(m.error);});
 const snapshot=()=>({wok:s?.wok,portions:s?.portions,hands:s?.hands,board:s?.board,errors,p:s?.positions});
 const send=(type,args={})=>ws.send(JSON.stringify({type,...args}));
 const until=(pred,l)=>wait(()=>s&&pred(s),l,snapshot);
 const visit=async(k,f)=>{send('visit',{station:k});await until(f,k);};
 const ingredient=async(k,crate)=>{
  await visit(crate,q=>q.hands[0]==='raw-'+k);
  await visit('board',q=>q.board.item==='raw-'+k);
  await visit('board',q=>q.board.item==='prep-'+k);
  await visit('board',q=>q.hands[0]==='prep-'+k);
  await visit('rice',q=>q.wok.parts.includes(k)&&!q.hands[0]);
 };
 try{
  send('create',{mode:'solo'});await until(q=>q.phase==='closed','created');
  assert.equal(s.plateLimit,3);assert.equal(s.plates,3);
  send('purchase',{kind:'table',key:'plot2',x:9,y:7,revision:s.revision,rotation:1});await until(q=>q.plateLimit===4,'table adds one plate');assert.equal(s.plates,4);
  send('open');await until(q=>q.phase==='open','open');
  await visit('riceSupply',q=>q.hands[0]==='raw-grain');
  await visit('scoop',q=>q.jobs.scoop?.unattended&&!q.hands[0]);
  send('move',{x:4,y:4});await until(q=>q.portions===1&&q.positions[0].x===4&&q.positions[0].y===4,'rice cooks unattended');
  await visit('scoop',q=>q.hands[0]==='cooked-rice'&&q.portions===0);
  await visit('rice',q=>q.wok.rice&&!q.hands[0]);
  await ingredient('veg','pantry');assert.equal(s.wok.mode,'rice');
  await visit('rice',q=>q.wok.ready==='rice');
  await visit('rack',q=>q.hands[0]==='plate');assert.equal(s.plates,3);
  await visit('rice',q=>q.hands[0]==='plated-rice');
  await visit('prepTable',q=>q.prepTables.prepTable.item==='plated-rice');
  for(const [k,crate] of [['veg','pantry'],['potato','potatoes'],['meat','butcher']])await ingredient(k,crate);
  assert.equal(s.wok.mode,'stew');
  await visit('rice',q=>q.wok.ready==='beefStew');
  await visit('rack',q=>q.hands[0]==='plate');
  await visit('rice',q=>q.hands[0]==='plated-beefStew');
  await visit('prepTable2',q=>q.prepTables.prepTable2.item==='plated-beefStew');
  await visit('rack',q=>q.hands[0]==='plate');await visit('prepTable3',q=>q.prepTables.prepTable3.item==='plate');
  await visit('rack',q=>q.hands[0]==='plate');assert.equal(s.plates,0);
  await visit('serve',q=>q.tray==='plate'&&!q.hands[0]);
  send('visit',{station:'rack'});await until(()=>errors.length===1,'rack refuses fifth plate');
  assert.equal(s.plates,0);assert(!s.hands[0]);
  console.log('PASS: 3 plates for 2 tables, +1 on purchase, no plate at zero, unattended rice is held and used, 3 toppings default to stew, and both finished dishes can be parked before any order.');
 }finally{ws.close();}
}
async function browserTest(){
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const p=await b.newPage({viewport:{width:960,height:440},hasTouch:true,isMobile:true});p.setDefaultTimeout(15000);
  let s;const errors=[],net=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)s=m.state;if(m.error)net.push(m.error);}));
  await p.route('**/game.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text()).replace('connect();\n\nfunction react','connect();window.__move=(x,y)=>send("move",{x,y});\n\nfunction react')});});
  await p.route('**/world3d.js',async route=>{
   const r=await route.fetch();
   const needle='  renderer.render(scene,camera);';
   const source=await r.text();
   assert(source.includes(needle));
   const probe=`  if (!window.__servingGeometry) window.__servingGeometry=()=>{
    const guest=[...guests.values()].find(g=>g.meal);
    let realTop=null;
    pieces.traverse(mesh=>{
     if(mesh.isMesh&&/Rounded.honey.oak.tabletop/i.test(mesh.name)){
      const p=mesh.getWorldPosition(new T.Vector3());
      if(guest&&Math.abs(p.x-guest.place.x)<.8&&Math.abs(p.z-guest.place.z)<.6)realTop=new T.Box3().setFromObject(mesh).max.y;
     }
    });
    const plate=guest?.meal;
    return {realTop,distance:plate?.position.distanceTo(guest.place),plate:plate?new T.Box3().setFromObject(plate).min.y:null};
   };`;
   await route.fulfill({response:r,body:source.replace(needle,needle+'\n'+probe)});
  });
  const until=(f,l)=>wait(()=>s&&f(s),l,()=>({p:s?.positions,guests:s?.guests,hands:s?.hands,wok:s?.wok,net,errors}));
  const move=async(x,y)=>{await p.evaluate(([x,y])=>window.__move(x,y),[x,y]);await until(s=>s.positions[0].x===x&&s.positions[0].y===y,'move');};
  await p.goto(url);await p.locator('#solo').tap();await p.locator('#shift').tap();await until(s=>s.phase==='open','open');
  assert(s.guests.filter(g=>g.phase==='waiting').length>=3);
  const spot=k=>p.locator('.spot[data-act='+k+']'),act=p.locator('[data-input=action]'),guide=p.locator('#next-cook');
  await move(3,8);await p.keyboard.press('Shift+ArrowDown');await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('ต้อนรับ'));await act.tap();
  await move(2,7);await p.keyboard.press('Shift+ArrowLeft');await until(s=>s.guests.some(g=>g.id===1&&g.phase==='ordered'),'seated first customer');
  assert.equal(s.guests.find(g=>g.id===1).dish,'vegStir');
  await move(3,8);await p.keyboard.press('Shift+ArrowDown');
  await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('ต้อนรับ'));await act.tap();
  await move(7,7);await p.keyboard.press('Shift+ArrowLeft');await until(s=>s.guests.some(g=>g.id===2&&g.phase==='ordered'),'seated second customer');
  const cards=p.locator('#order-stack .ticket-service-food'),food=p.locator('#order-card'),drink=p.locator('#drink-order-card');
  const other=cards.filter({hasText:'สเต๊ก'});
  await other.waitFor();
  assert.deepEqual(await cards.evaluateAll(els=>els.map(el=>[el.dataset.guestId,el.querySelector('.ticket-title b').textContent])),[['1','T1'],['2','T2']]);
  assert(await food.isVisible());assert(await other.isVisible());
  const badge1=p.locator('.table-food-badge[data-guest-id="1"]'),badge2=p.locator('.table-food-badge[data-guest-id="2"]');
  await badge1.waitFor();await badge2.waitFor();
  const art=el=>el.innerHTML;
  assert.equal(await badge1.locator('svg').evaluate(art),await food.locator('.ticket-dish svg').evaluate(art));
  assert.equal(await badge2.locator('svg').evaluate(art),await other.locator('.ticket-dish svg').evaluate(art));
  assert.deepEqual(await cards.evaluateAll(els=>{
   const stack=els[0].parentElement.getBoundingClientRect(),a=els[0].getBoundingClientRect(),b=els[1].getBoundingClientRect();
   return [a.top===b.top,a.right<b.left,b.right<=stack.right];
  }),[true,true,true]);
  const meter1=badge1.locator('progress'),meter2=badge2.locator('progress');
  const clock2=other.getByRole('progressbar');
  await meter1.waitFor();await meter2.waitFor();await clock2.waitFor();
  assert.equal(await meter1.getAttribute('max'),'75');
  const before=Number(await clock2.getAttribute('aria-valuenow'));
  await p.waitForFunction(n=>Number(document.querySelector('.order-ticket[data-guest-id="2"] [role="progressbar"]').getAttribute('aria-valuenow'))<n,before);
  assert.equal(await p.locator('.guest-hearts').count(),0);
  await food.waitFor();assert.match(await food.innerText(),/สลัด/);assert.equal(await drink.isVisible(),false);
  const vegSvg=await food.locator('.ticket-parts svg').evaluate(el=>el.innerHTML);
  assert.equal(await p.locator('.table-order-icons').count(),0);
  await spot('pantry').tap();await until(s=>s.hands[0]==='raw-veg','raw');
  await guide.tap();await until(s=>s.board.item==='raw-veg','board');
  await act.tap();await until(s=>s.board.item==='prep-veg','cut');await act.tap();await until(s=>s.hands[0]==='prep-veg','collected leaves');
  await guide.tap();await until(s=>s.wok.parts.includes('veg'),'staged');
  const panVeg=p.locator('.wok-parts-cue [data-kind=veg][data-active=true] svg');await panVeg.waitFor();
  assert.equal(await panVeg.evaluate(el=>el.innerHTML),vegSvg);
  const appearance=el=>{
   const pick=(node,props)=>Object.fromEntries(props.map(prop=>[prop,getComputedStyle(node)[prop]]));
   return {chip:pick(el.parentElement,['width','height','borderRadius','borderColor','backgroundColor']),image:pick(el,['width','height','opacity']),tray:pick(el.parentElement.parentElement,['borderRadius','backgroundColor','gap'])};
  };
  assert.deepEqual(await food.locator('.ticket-parts [data-kind=veg] svg').evaluate(appearance),await panVeg.evaluate(appearance));
  assert.deepEqual(await food.locator('.ticket-parts .ingredient-chip').evaluateAll(els=>els.map(el=>el.dataset.kind)),['veg']);
  assert.equal(await p.locator('.wok-parts-cue [data-kind=grain]').isVisible(),false);
  assert.equal(await food.getAttribute('data-compact'),'false');
  await guide.tap();await until(s=>s.wok.ready==='vegStir','salad ready');
  await spot('rack').tap();await until(s=>s.hands[0]==='plate','plate');
  await spot('rice').tap();await until(s=>s.hands[0]==='plated-vegStir','plated');
  await move(2,7);await p.keyboard.press('Shift+ArrowLeft');
  await p.waitForFunction(()=>document.querySelector('[data-input=action]').textContent.includes('เสิร์ฟอาหาร'));await act.tap();
  await p.locator('#order-card[data-served=true]').waitFor();
  await until(s=>s.guests.some(g=>g.id===1&&g.foodServed&&!g.drinkServed&&g.phase==='bill'),'food alone then bill');
  assert.equal(await p.locator('.table-order-icons').count(),0);
  assert.equal(await drink.isVisible(),false);
  assert.equal(await cards.count(),2);
  assert.equal(await other.getAttribute('data-served'),'false');
  assert.equal(await badge1.getAttribute('data-served'),'true');
  assert.equal(await badge2.getAttribute('data-served'),'false');
  assert.equal(await meter1.isVisible(),false);assert(await meter2.isVisible());
  assert.equal(await food.getByRole('progressbar').count(),0);assert(await clock2.isVisible());
  const hearts=p.locator('.guest-hearts[data-guest-id="1"]');
  await hearts.waitFor({state:"attached"});
  assert.equal(await hearts.locator('svg').count(),3);
  assert.equal(await p.locator('.guest-hearts[data-guest-id="2"]').count(),0);
  await p.waitForFunction(()=>{
   const hit=window.__servingGeometry?.();
   return hit?.realTop!=null&&hit.distance<.002&&hit.plate!=null&&hit.plate>=hit.realTop&&hit.plate-hit.realTop<.015;
  }); // Read real world-space mesh bounds after the plate settles.
  await p.waitForFunction(()=>[...document.querySelectorAll('.guest-hearts i')].some(i=>Number(getComputedStyle(i).opacity)>.5));
  await p.screenshot({path:'test-output/food-only-tickets.png'});
  await hearts.waitFor({state:'detached'});
  const four=await cards.evaluateAll(els=>{
   const stack=els[0].parentElement;
   const extras=Array.from({length:3},()=>els[0].cloneNode(true));
   stack.append(...extras);
   const edge=stack.getBoundingClientRect().right;
   const result=[...stack.children].map(x=>x.getBoundingClientRect().right<=edge);
   for(const x of extras)x.remove();
   return result;
  });
  assert.deepEqual(four,[true,true,true,true,false]);
  await p.setViewportSize({width:320,height:568});
  const layout=await food.evaluate(card=>{
   // Stress-test older five-icon tickets with a long unbroken Thai title.
   const name=card.querySelector('.ticket-name');name.textContent='ข้าวผัดเนื้อผักมันฝรั่งสูตรพิเศษ';
   const tray=card.querySelector('.ticket-parts');
   for(let i=0;i<4;i++)tray.append(tray.firstElementChild.cloneNode(true));
   const box=card.getBoundingClientRect();
   const contents=[name,tray,...tray.children].map(el=>el.getBoundingClientRect());
   const shop=document.getElementById('shop-sign').getBoundingClientRect();
   return {shopClear:box.right<=shop.left||box.top>=shop.bottom,inBounds:contents.every(r=>r.left>=box.left&&r.right<=box.right),nameFits:name.scrollWidth<=name.clientWidth,wrapped:tray.lastElementChild.offsetTop>tray.firstElementChild.offsetTop};
  });
  assert.deepEqual(layout,{shopClear:true,inBounds:true,nameFits:true,wrapped:true});
  await p.screenshot({path:'test-output/ticket-narrow-layout.png'});

  assert.equal(s.served,1);assert.deepEqual(net,[]);assert.deepEqual(errors,[]);
  console.log('PASS: shared ingredient art, food-only ticket, no orders overhead, food directly leads to bill.');
 }finally{await b.close();}
}
await Promise.all([browserTest(),...(!process.env.BROWSER_ONLY?[wireTest()]:[])]);
