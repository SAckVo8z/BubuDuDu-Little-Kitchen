import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const url=new URL(process.env.GAME_URL||'http://127.0.0.1:8813/');url.searchParams.set('chefRender','illustrated');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const tab=await browser.newPage({viewport:{width:1060,height:500}}),friend=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const errors=[];
 for(const p of [tab,friend]){
  p.setDefaultTimeout(16000);p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   const WS=WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);if(this.url.endsWith('/play')){
    window.__play=this;this.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.state)window.__room=m.state;if(m.error)(window.__serverErrors??=[]).push(m.error);});
   }}};
  });
 }
 await tab.route('**/world3d.js',async route=>{
  const r=await route.fetch(),body=await r.text(),headers=r.headers();delete headers['content-length'];
  const inspect=`
   window.__menuChefs=Object.fromEntries(actors.map(a=>{
    const art=a.illustration;
    if(!art)return [a.character,null];
    const {node}=art;
    const socket=a.lift?.socket;
    return [a.character,{visible:node.visible,heading:node.userData.heading,pose:node.userData.pose,step:node.userData.step,
     originalVisible:a.rig.getObjectByName('RoundedHead')?.visible,held:a.held,item:socket?.children[0]?.userData.item,socketVisible:socket?.visible,
     itemY:socket?.getWorldPosition(new T.Vector3()).project(camera).y-a.pivot.getWorldPosition(new T.Vector3()).project(camera).y,
     floor:[a.pivot.position.x,a.pivot.position.z],sprite:node.isSprite,transparent:art.art.getContext('2d').getImageData(0,0,1,1).data[3]===0}];
   }));window.__roomIs3D=!!stations3D.get('soda')&&renderer.isWebGLRenderer;
   `;
   await route.fulfill({response:r,headers,body:body.replace('renderer.render(scene,camera);',inspect+'renderer.render(scene,camera);')});
 });
 const send=(type,args={})=>tab.evaluate(m=>window.__play.send(JSON.stringify(m)),{type,...args});
 await tab.goto(url.href);await tab.locator('#create').click();await tab.waitForURL(/room=/);
 await friend.goto(tab.url());await friend.locator('#join button').tap();
 await tab.waitForFunction(()=>window.__room.characters.length===2);
 await tab.locator('#shift').click();
 await tab.waitForFunction(()=>window.__roomIs3D&&Object.values(window.__menuChefs).every(a=>a?.visible&&a.sprite&&a.transparent&&a.originalVisible===false));
 // Capturing both faces up close enough to read, using only normal game movement.
 await friend.keyboard.press('Shift+ArrowDown');
 await tab.waitForFunction(()=>Object.values(window.__menuChefs).every(a=>a.heading==='down'));
 await tab.screenshot({path:'test-output/menu-chefs-in-game.png'});
 await tab.keyboard.press('Shift+ArrowUp');
 await tab.waitForFunction(()=>window.__menuChefs.bubu.heading==='up');
 await tab.keyboard.press('ArrowRight');
 await tab.waitForFunction(()=>window.__menuChefs.bubu.heading==='right'&&window.__menuChefs.bubu.pose==='walk'&&Math.abs(window.__menuChefs.bubu.step)===1);
 await send('visit',{station:'soda'});
 await tab.waitForFunction(()=>window.__room.jobs.soda?.stage==='working'&&window.__menuChefs.bubu.pose==='work');
 await tab.waitForFunction(()=>window.__room.soda===1);
 await send('visit',{station:'soda'});
 await tab.waitForFunction(()=>window.__menuChefs.bubu.held==='soda'&&window.__menuChefs.bubu.item==='soda'&&window.__menuChefs.bubu.socketVisible);
 await send('visit',{station:'bin'});
 await tab.waitForFunction(()=>!window.__room.hands[0]);
 await send('visit',{station:'rack'});
 await tab.waitForFunction(()=>window.__menuChefs.bubu.held==='plate'&&window.__menuChefs.bubu.item==='plate'&&window.__menuChefs.bubu.socketVisible);
 const plate=await tab.evaluate(()=>window.__menuChefs.bubu);assert(plate.itemY>0 && plate.itemY<.075,'plate stays near the apron, not over the face');
 await tab.screenshot({path:'test-output/menu-chef-holding-plate.png'});
 assert.deepEqual(errors,[]);assert.deepEqual(await tab.evaluate(()=>window.__serverErrors??[]),[]);
 console.log('PASS: both illustrated chefs render in the 3D room. Direction and walk frames switch, soda works, and plate and cup still use the native 3D item socket.');
}finally{await browser.close();}
