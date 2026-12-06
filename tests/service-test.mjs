import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {crates,dishes} from '../public/menu.js';
import {tablesFor} from '../customers.mjs';
const visual=!!process.env.CARRY_MENU;
const harness=visual?await import('./carry-room-test.mjs'):null;
const room=visual?await harness.openCarryRoom():null;
const child=visual?null:spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
const [line]=child?await once(child.stdout,'data'):[''];
const url=visual?'':(process.env.GAME_BACKEND||'http://127.0.0.1:'+line.toString().match(/port: (\d+)/)[1]).replace('http:','ws:')+'/play';
const peers=room?.peers||[];
async function peer(){const sock=new WebSocket(url),p={sock,errors:[]};peers.push(p);sock.on('message',data=>{const m=JSON.parse(data);if(m.state)Object.assign(p,m);if(m.error)p.errors.push(m.error);});await once(sock,'open');return p;}
const send=(p,type,args={})=>p.sock.send(JSON.stringify({type,...args}));
async function until(fn,msg){const start=Date.now();while(!fn()){if(Date.now()-start>12000)throw Error('Timeout: '+msg+' '+JSON.stringify(peers.map(p=>({pos:p.state?.positions,hand:p.state?.hands,board:p.state?.board,events:p.errors.slice(-3)}))));await sleep(25);}}
try {
 const [a,b]=visual?peers:[await peer(),await peer()];
 if(!visual){send(a,'create');await until(()=>a.state,'create');send(b,'join',{code:a.code});await until(()=>b.state,'join');}
 const wait=(fn,msg)=>until(()=>fn(a.state)&&fn(b.state),msg);
 const move=async(p,x,y)=>{send(p,'move',{x,y});await wait(s=>s.positions[p.seat].x===x&&s.positions[p.seat].y===y,'move '+x+','+y);};
 const visit=async(p,station,pred)=>{send(p,'visit',{station});await wait(pred,'station '+station);if(visual)await harness.recordHands(peers,p);};
 send(a,'open');await wait(s=>s.phase==='open','open');
 send(a,'pizza');await until(()=>a.errors.includes('ต้องซื้อเครื่องก่อน'),'locked oven');
 send(a,'close');await wait(s=>s.phase==='closed','close');assert.equal(a.state.cash,170);
 for(const slot of ['burger','pizza','fries']){send(a,'buyMachine',{slot});await wait(s=>s.machines.includes(slot),slot);}
 assert.equal(a.state.cash,25);
 const relocate=async(key,x,y)=>{send(a,'relocate',{key,x,y,revision:a.state.revision});await wait(s=>s.layout[key]?.x===x&&s.layout[key]?.y===y,key);};
 send(a,'relocate',{key:'pizza',x:3,y:8,revision:a.state.revision});await until(()=>a.errors.includes('เว้นทางเข้าร้าน'),'door');
 const rev=a.state.revision;await relocate('pizza',5,2);
 send(b,'relocate',{key:'pizza',x:1,y:4,revision:rev});await until(()=>b.errors.includes('ผังเพิ่งเปลี่ยน กรุณาเลือกอีกครั้ง'),'concurrent layout');
 await relocate('board',3,3);await relocate('base0',3,6);await relocate('sink',4,3);assert.equal(a.state.cash,25);
 send(a,'open');await wait(s=>s.phase==='open','open day');
 const cooked=new Set();
 for(let i=0;i<4;i++){
  await wait(s=>s.guests.some(g=>g.phase==='waiting'),'arrival');await move(b,4,7);send(b,'turn',{dx:0,dy:1});await wait(s=>s.positions[1].dir==='down','face guest');
  send(b,'action');await wait(s=>s.guests.some(g=>g.phase==='following'),'greet');
  await move(b,3,7);await wait(s=>s.guests.some(g=>g.phase==='ordered'),'seat');
  const g=a.state.guests.find(g=>g.phase==='ordered');assert.equal(g.table,0);assert.deepEqual(tablesFor(a.state)[0],{x:3,y:6});
  const ingredient=dishes[g.dish].ingredient,crate=Object.keys(crates).find(k=>crates[k]===ingredient);
  await visit(b,crate,s=>s.hands[1]==='raw-'+ingredient);
  if(i===0){
   await visit(a,'scoop',s=>s.portions>0);
   await move(a,3,2);
   // The chef actually holds a raw vegetable; the stove must leave it intact.
   await visit(b,'serve',s=>s.tray==='raw-'+ingredient);
   await move(b,3,7);
   await visit(a,'serve',s=>s.hands[0]==='raw-'+ingredient);
   send(a,'visit',{station:g.dish});
   await until(()=>a.errors.includes('ต้องเตรียมผักที่เขียงก่อน'),'reject raw');
   assert.equal(a.state.rice,0);
   await visit(a,'board',s=>s.board.item==='raw-'+ingredient);
  }else await visit(b,'board',s=>s.board.item==='raw-'+ingredient);
  const chopper=i===0?a:b;send(chopper,'action');await wait(s=>s.board.readyAt>0,'chopping');
  await wait(s=>s.board.item==='prep-'+ingredient,'prepared');
  if(i!==0)await move(b,3,7);
  await visit(a,'board',s=>s.hands[0]==='prep-'+ingredient);
  if(g.dish==='rice'&&!a.state.portions)await visit(a,'scoop',s=>s.portions>0);
  await visit(a,g.dish,s=>g.dish==='rice'?s.rice>0:s.stock[g.dish]>0);cooked.add(g.dish);
  await visit(a,'soda',s=>s.soda>0);await move(a,7,6);await visit(b,'rack',s=>s.hands[1]==='plate');
  await visit(b,g.dish,s=>s.hands[1]==='plated-'+g.dish);await visit(b,'soda',s=>s.hands[1]==='meal-'+g.dish);await move(b,3,7);send(b,'turn',{dx:0,dy:-1});await wait(s=>s.positions[1].dir==='up','face table');
  send(b,'action');await wait(s=>s.guests.some(q=>q.id===g.id&&q.phase==='bill'),'deliver');
  const old=a.state.cash;
  if(i===3){await move(a,4,6);send(a,'turn',{dx:-1,dy:0});await wait(s=>s.positions[0].dir==='left','face bill');}
  send(b,'action');if(i===3)send(a,'action');
  await wait(s=>s.cash>old,'bill');const paid=a.state.cash;
  if(i!==3)send(b,'action');
  await wait(s=>s.hands.includes('dirty'),'clear');
  assert.equal(a.state.cash,paid);const cleaner=a.state.hands[0]==='dirty'?a:b;
  await visit(cleaner,'sink',s=>s.plates===6 && !s.hands.includes('dirty'));

 }
 assert.deepEqual([...cooked].sort(),['burger','fries','pizza','rice']);
 assert.equal(a.state.served,4);assert.equal(a.state.cost,45);assert.equal(a.state.power,15);
 console.log('PASS: both clients agree on layout, blocked doorway, stale edit, machine prices, locked menu, relocated oven/table, four actual orders, one payment per bill, six clean plates recovered.');
}finally{if(visual)await room.browser.close();else{peers.forEach(p=>p.sock.close());child.kill();}}
