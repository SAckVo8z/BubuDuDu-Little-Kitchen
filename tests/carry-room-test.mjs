import {chromium} from 'playwright-core';
import {walkable} from '../public/map.js';
import {inspectCarry,checkCarry} from './carry-review.mjs';

export async function openCarryRoom(){
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 const peers=[];
 for(let i=0;i<2;i++){
  const p=await browser.newPage({viewport:{width:i?736:844,height:i?414:390},hasTouch:true,isMobile:true});
  const peer={p,errors:[],seat:i};peers.push(peer);
  await inspectCarry(p);
  await p.addInitScript(()=>{window.WebSocket=class extends WebSocket{constructor(...args){super(...args);window.gameSocket=this;}};});
  p.on('websocket',socket=>socket.on('framereceived',({payload})=>{const m=JSON.parse(payload);if(m.state)Object.assign(peer,m);if(m.error)peer.errors.push(m.error);}));
  await p.goto(i?peers[0].p.url():'http://127.0.0.1:8787/');
  await p.locator(i?'#join button':'#create').tap();await p.locator('#game').waitFor();
  peer.sock={send:msg=>p.evaluate(msg=>gameSocket.send(msg),msg)};
 }
 return {browser,peers};
}
export async function recordHands(peers,actor){
 const hand=actor.state.hands[actor.seat];
 if(!hand){await checkCarry(peers,actor.seat,null,'menu');return;}
 const initial=actor.state.positions[actor.seat].dir;
 const dirs={down:[0,1],up:[0,-1],left:[-1,0],right:[1,0]};
 async function face(dir){
  const [dx,dy]=dirs[dir],yaw=Math.atan2(dx,dy);
  await actor.sock.send(JSON.stringify({type:'turn',dx,dy}));
  await actor.p.waitForFunction(([i,v])=>Math.cos(liftViews[i].yaw-v)>.999,[actor.seat,yaw]);
 }
 const pos=actor.state.positions[actor.seat];
 const angle=['down','right','left','up'].find(k=>walkable(pos.x+dirs[k][0],pos.y+dirs[k][1],actor.state));
 await face(angle||initial);await checkCarry(peers,actor.seat,hand,'menu',true);await face(initial);
}

