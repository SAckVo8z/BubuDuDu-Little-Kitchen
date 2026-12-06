import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {crates,dishes} from '../public/menu.js';
import {tablesFor} from '../customers.mjs';
const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:'0'}});
const [line]=await once(child.stdout,'data');
const url=(process.env.GAME_BACKEND||'http://127.0.0.1:'+line.toString().match(/port: (\d+)/)[1]).replace('http:','ws:')+'/play';
const peers=[];
async function peer(){const sock=new WebSocket(url),p={sock,errors:[]};peers.push(p);sock.on('message',data=>{const m=JSON.parse(data);if(m.state)Object.assign(p,m);if(m.error)p.errors.push(m.error);});await once(sock,'open');return p;}
const send=(p,type,args={})=>p.sock.send(JSON.stringify({type,...args}));
async function until(fn,msg){const start=Date.now();while(!fn()){if(Date.now()-start>12000)throw Error('Timeout: '+msg+' '+JSON.stringify(peers.map(p=>({pos:p.state?.positions,hand:p.state?.hands,board:p.state?.board,events:p.errors.slice(-3)}))));await sleep(25);}}
try {
 const a=await peer(),b=await peer();send(a,'create');await until(()=>a.state,'create');send(b,'join',{code:a.code});await until(()=>b.state,'join');
 const wait=(fn,msg)=>until(()=>fn(a.state)&&fn(b.state),msg);
 const move=async(p,x,y)=>{send(p,'move',{x,y});await wait(s=>s.positions[p.seat].x===x&&s.positions[p.seat].y===y,'move '+x+','+y);};
 const visit=async(p,station,pred)=>{send(p,'visit',{station});await wait(pred,'station '+station);};
 const face=async(p,dx,dy)=>{
  send(p,'turn',{dx,dy});
  const dir=dx<0?'left':dx>0?'right':dy<0?'up':'down';
  await wait(s=>s.positions[p.seat].dir===dir,'turn');
 };
 const both=(type,args)=>{send(a,type,args);send(b,type,args);};
 const press=(p,verb,target)=>send(p,'action',{verb,target});
 send(a,'relocate',{key:'bin',x:5,y:4,revision:0});await wait(s=>s.layout.bin?.x===5,'bin');
 send(a,'open');await wait(s=>s.phase==='open','open');
 await move(b,4,3);await move(a,2,3);
 send(a,'step',{dx:1,dy:0});send(b,'step',{dx:-1,dy:0});
 await wait(s=>s.positions.some(p=>p.x===3&&p.y===3),'simultaneous approach');
 await sleep(220);
 const [p,q]=a.state.positions;assert.notEqual(p.x,q.x);assert.equal(Math.abs(p.x-q.x),1);
 const left=p.x<q.x?a:b,right=left===a?b:a;
 await face(left,1,0);const old=a.state.positions.map(p=>[p.x,p.y]);
 send(left,'dash');await sleep(240);assert.deepEqual(a.state.positions.map(p=>[p.x,p.y]),old);
 await move(right,4,2);await move(left,3,4);
 // A cardinal grid route alternates axes for a diagonal drag. Vary the travel time of each input.
 await move(a,3,3);await move(b,5,3);
 for(const [delay,dx,dy] of [[55,0,1],[170,1,0],[85,0,-1]]){
  await sleep(delay);send(a,'step',{dx,dy});await sleep(135);
  assert.deepEqual(a.state.positions,b.state.positions);assert.notDeepEqual(a.state.positions[0],a.state.positions[1]);
 }
 await visit(a,'pantry',s=>s.hands[0]==='raw-veg');
 await move(a,4,4);await face(a,0,1);
 await visit(b,'butcher',s=>s.hands[1]==='raw-meat');
 await move(b,4,6);await face(b,0,-1);
 press(b,'trayDrop','serve');await wait(s=>s.tray==='raw-meat','B drop');
 press(a,'trayDrop','serve');await until(()=>a.errors.includes('เป้าหมายเปลี่ยนแล้ว'),'stale drop rejected');
 assert.equal(a.state.hands[0],'raw-veg');assert.equal(a.state.tray,'raw-meat');
 await face(a,1,0);press(a,'discard','bin');await wait(s=>!s.hands[0],'intentional discard');
 await visit(a,'pantry',s=>s.hands[0]==='raw-veg');
 await visit(a,'board',s=>s.board.item==='raw-veg');
 await move(b,6,3);await face(b,1,0);press(a,'chop','board');
 await wait(s=>s.board.item==='prep-veg','prep');
 both('action',{verb:'boardPick',target:'board'});
 await wait(s=>s.hands.includes('prep-veg'),'race');
 await sleep(180);assert.equal(a.state.hands.filter(h=>h==='prep-veg').length,1);assert.equal(a.state.board.item,null);
 assert.deepEqual(a.state.hands,b.state.hands);
 // The east aisle admits two chefs travelling in opposite directions.
 await move(a,9,4);await move(b,10,6);
 send(a,'move',{x:9,y:6});send(b,'move',{x:10,y:4});
 await wait(s=>s.positions[0].x===9&&s.positions[0].y===6&&s.positions[1].x===10&&s.positions[1].y===4,'wide two-way aisle');
 await move(a,2,4);await move(b,2,6);
 send(a,'step',{dx:0,dy:1});send(b,'step',{dx:0,dy:-1});await sleep(280);
 const gate=a.state.positions;assert.equal(gate.filter(p=>p.x===2&&p.y===5).length,1);
 if(gate[0].y===5){await move(a,3,4);await move(b,2,4);}else{await move(b,3,6);await move(a,2,6);}
 console.log('PASS: 12-column map, simultaneous opposite traffic in the east aisle, single-file staff gate, retreat and pass.');
 console.log('PASS: two clients converge under variable input delay; head-on step, dash blocked by peer, sidestep, stale drop next to bin refused without item loss, explicit discard, exactly one prepared pickup.');
}finally{peers.forEach(p=>p.sock.close());child.kill();}
