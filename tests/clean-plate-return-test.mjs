import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root=new URL('../',import.meta.url);
const renderers=process.env.TEST_RENDERER?[process.env.TEST_RENDERER]:['3d','2d'];
assert(renderers.every(renderer=>['3d','2d'].includes(renderer)),'TEST_RENDERER must be 3d or 2d');
const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
let browser;
try{
 const [line]=await once(child.stdout,'data');
 const url='http://127.0.0.1:'+line.toString().match(/port: (\d+)/)[1];
 await mkdir(new URL('test-output/',root),{recursive:true});
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 for(const renderer of renderers){
  const p=await browser.newPage({viewport:{width:950,height:448},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(15000);
  const errors=[],serverErrors=[],inventoryErrors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('websocket',ws=>ws.on('framereceived',({payload})=>{
   const m=JSON.parse(payload);
   if(m.error)serverErrors.push(m.error);
   if(!m.state)return;
   const s=m.state;
   const loose=[...s.hands,s.tray,...Object.values(s.prepTables||{}).map(slot=>slot.item)]
    .filter(item=>['plate','washed-plate','dirty'].includes(item)||/^(plated|meal)-/.test(item)).length;
   const served=(s.guests||[]).filter(g=>g.phase==='bill'||g.phase==='ordered'&&g.foodServed).length;
   const total=s.plates+(s.cleanSink||0)+(s.dirtySink||0)+(s.sinkLoad||0)+(s.jobs.sink?.count||0)+loose+s.dirtyTables.length+served;
   if(total!==s.plateLimit)inventoryErrors.push({total,limit:s.plateLimit,hands:s.hands});
  }));
  await p.addInitScript(()=>{
   const WS=WebSocket;
   window.WebSocket=class extends WS{
    constructor(...args){super(...args);if(this.url.endsWith('/play')){
     window.__play=this;
     this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;});
    }}
   };
  });
  if(renderer==='3d')await p.route('**/world3d.js',async route=>{
   const response=await route.fetch(),source=await response.text(),marker='renderer.render(scene,camera);';
   assert(source.includes(marker),'3D render hook exists');
   const probe=`{
    const rack=scene.getObjectByName('PlateStorageRack');
    window.__plateStorage={visible:cleanPlates.filter(p=>p.visible).length,capacity:cleanPlates.length,
     shelves:['PlateShelf0','PlateShelf1'].map(name=>!!rack?.getObjectByName(name)),
     names:cleanPlates.map(p=>p.name)};
   }`;
   await route.fulfill({response,body:source.replace(marker,probe+marker)});
  });
  await p.goto(url+'/?renderer='+renderer);
  await p.locator('#solo').tap();
  await p.waitForFunction(()=>window.__room?.phase==='closed');
  // Actual table purchases add inventory beyond the four-plate visual limit.
  for(const slot of [0,1]){
   await p.evaluate(slot=>window.__play.send(JSON.stringify({type:'table',slot})),slot);
   await p.waitForFunction(slot=>window.__room.slots[slot]==='table'&&window.__room.plateLimit===4+slot,slot);
  }
  assert.equal(await p.evaluate(()=>window.__room.plates),5);
  await p.locator('#shift').tap();
  await p.locator('#management').waitFor({state:'hidden'});
  if(renderer==='3d')await p.waitForFunction(()=>document.querySelector('#kitchen-3d')?.dataset.bubu==='loaded');
  const rack=p.locator('.spot[data-act="rack"]'),action=p.locator('[data-input="action"]');
  const waitHand=hand=>p.waitForFunction(hand=>window.__room.hands[0]===hand,hand);
  const expectReturnAction=()=>p.waitForFunction(()=>{
   const b=document.querySelector('[data-input="action"]');
   return b?.dataset.verb==='rackReturn'&&b.dataset.target==='rack'&&b.textContent.includes('เก็บจานเข้าชั้น');
  });
  const expectRackVisual=async()=>{
   if(renderer==='2d'){
    await p.waitForFunction(()=>{
     const plates=[...document.querySelectorAll('#fix-rack [data-rack-plate]')];
     return plates.length===4&&plates.filter(p=>p.getAttribute('visibility')==='visible').length===Math.min(window.__room.plates,4);
    });
    return;
   }
   await p.waitForFunction(()=>{
    const rack=window.__plateStorage,s=window.__room;
    return rack?.visible===Math.min(s.plates,4)&&rack.capacity===Math.min(s.plateLimit,4)&&rack.shelves.every(Boolean)
     &&rack.names.every((name,i)=>name==='StoredCleanPlate'+i);
   });
  };
  const expectStored=async()=>{
   await p.waitForFunction(()=>!window.__room.hands[0]&&window.__room.plates===window.__room.plateLimit);
   await p.waitForFunction(()=>document.querySelector('#msg').textContent.includes('เก็บจานเข้าชั้นแล้ว'));
   await expectRackVisual();
  };
  const takePlate=async()=>{
   await rack.tap();await waitHand('plate');
   await p.waitForFunction(()=>window.__room.plates===window.__room.plateLimit-1);
   await expectReturnAction();
   await expectRackVisual();
  };

  // A clean, unused plate can be returned by tapping its rack.
  await takePlate();await rack.tap();await expectStored();
  // Tapping an empty-handed chef's rack still takes exactly one plate.
  await takePlate();
  await action.tap();await expectStored();
  // Keyboard activation uses the same visible contextual action.
  await takePlate();await action.focus();await p.keyboard.press('Enter');await expectStored();

  // Resting an unused plate on any prep table keeps it clean and returnable.
  for(const key of ['prepTable','prepTable2','prepTable3']){
   await takePlate();
   const table=p.locator('.spot[data-act="'+key+'"]');
   await table.tap();
   await p.waitForFunction(key=>window.__room.prepTables[key].item==='plate'&&!window.__room.hands[0],key);
   await table.tap();await waitHand('plate');
   await p.waitForFunction(key=>!window.__room.prepTables[key].item,key);
   await rack.tap();await expectStored();
  }

  // Five actual plates display four; taking two leaves three visible plates.
  for(const [key,count] of [['prepTable2',4],['prepTable3',3]]){
   await rack.tap();await waitHand('plate');
   await p.waitForFunction(count=>window.__room.plates===count,count);
   await expectRackVisual();
   await p.locator('.spot[data-act="'+key+'"]').tap();
   await p.waitForFunction(key=>window.__room.prepTables[key].item==='plate'&&!window.__room.hands[0],key);
  }
  // Returning both restores five in storage while the display remains capped at four.
  for(const [key,count] of [['prepTable2',4],['prepTable3',5]]){
   await p.locator('.spot[data-act="'+key+'"]').tap();await waitHand('plate');
   await rack.tap();
   await p.waitForFunction(count=>window.__room.plates===count&&!window.__room.hands[0],count);
   await expectRackVisual();
  }
  await expectStored();

  // The existing washed-plate path still returns one plate without duplication.
  await takePlate();
  await p.locator('.spot[data-act="bin"]').tap();
  await p.waitForFunction(()=>!window.__room.hands[0]&&window.__room.dirtySink===1);
  // Approach first: the leftmost sink is outside the camera after visiting the bin.
  await p.evaluate(()=>window.__play.send(JSON.stringify({type:'move',x:0,y:2})));
  await p.waitForFunction(()=>window.__room.positions[0].x===0&&window.__room.positions[0].y===2);
  await p.keyboard.press('Shift+ArrowUp');
  await p.waitForFunction(()=>document.querySelector('[data-input="action"]').dataset.verb==='sink');
  await action.tap();
  await p.waitForFunction(()=>window.__room.cleanSink===1&&!window.__room.jobs.sink);
  await p.waitForFunction(()=>document.querySelector('[data-input="action"]').dataset.verb==='washPickup');
  await action.tap();await waitHand('washed-plate');
  await p.waitForFunction(()=>window.__room.cleanSink===0);
  await rack.tap();await expectStored();
  assert.deepEqual(errors,[],renderer+' page errors');
  assert.deepEqual(serverErrors,[],renderer+' server errors');
  assert.deepEqual(inventoryErrors,[],renderer+' plate inventory');
  await p.screenshot({path:fileURLToPath(new URL('test-output/clean-plate-return'+(renderer==='2d'?'-2d':'')+'.png',root))});
  await p.close();
 }
 console.log('PASS: mobile '+renderers.join('/')+' rack tap, touch/keyboard return, all prep-table round trips, washed-plate return, five real plates with four displayed, feedback, and conserved inventory.');
}finally{
 await browser?.close();child.kill();
}
