import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';
import {openCarryRoom} from './carry-room-test.mjs';
import {checkCarry} from './carry-review.mjs';
const room=await openCarryRoom(),[a,b]=room.peers;
const game=room.peers;
const wait=(p,fn,arg)=>p.p.waitForFunction(fn,arg,{timeout:10000});
try{
 await a.p.locator('#shift').tap();
 await a.p.locator('.spot[data-act=soda]').tap();await wait(a,()=>liftAction&&!liftViews[0].job&&document.querySelector('[data-input=action]').dataset.verb==='takeDrink');
 await a.p.locator('[data-input=action]').tap();await checkCarry(game,0,'soda','exchange',true);
 await a.p.reload();await a.p.locator('#game').waitFor();await checkCarry(game,0,'soda','reload',true);
 await a.sock.send(JSON.stringify({type:'move',x:3,y:4}));
 await wait(a,()=>liftViews[0].walking&&liftViews[0].item==='soda'&&liftViews[0].drawn>0);
 await a.p.locator('.spot[data-act=serve]').tap();await checkCarry(game,0,null,'put');
 await b.p.locator('.spot[data-act=serve]').tap();await checkCarry(game,1,'soda','exchange',true);
 await b.sock.send(JSON.stringify({type:'move',x:5,y:7}));
 await wait(b,()=>liftViews[1].walking&&liftViews[1].item==='soda');
 for(const [dx,dy,view] of [[0,1,'front'],[1,0,'side']]){
  await b.p.waitForFunction(()=>!liftViews[1].walking);await b.sock.send(JSON.stringify({type:'turn',dx,dy}));
  await wait(b,yaw=>Math.cos(liftViews[1].yaw-yaw)>.999,Math.atan2(dx,dy));
  await checkCarry(game,1,'soda',view,true);await b.p.screenshot({path:'test-output/lift-'+view+'-soda-full.png'});
 }
 await b.p.locator('.spot[data-act=bin]').tap();await checkCarry(game,1,null,'discard');
 assert.equal(a.state.tray,null);assert(game.every(d=>d.state.hands.every(x=>x===null)));
 console.log('PASS: both rendered the soda in front of the chef, kept the same single prop after reconnect, pass to partner, movement, front and side in game, explicit bin empty on both.');
}finally{await room.browser.close();}

