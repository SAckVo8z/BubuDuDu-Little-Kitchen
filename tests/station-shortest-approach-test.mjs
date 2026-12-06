import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {walkable} from '../public/map.js';

const game=new URL(process.env.GAME_URL||'http://127.0.0.1:8808/');
const ws=new WebSocket((game.protocol==='https:'?'wss://':'ws://')+game.host+'/play');
await once(ws,'open');
let s;const errors=[],trace=[];
ws.on('message',raw=>{const m=JSON.parse(raw);if(m.state){s=m.state;trace.push(s);}if(m.error)errors.push(m.error);});
const send=(type,extra={})=>ws.send(JSON.stringify({type,...extra}));
async function until(pred,label){
 const deadline=Date.now()+13000;
 while(!s||!pred(s)){
  if(Date.now()>deadline)throw Error(label+' '+JSON.stringify({pos:s?.positions,jobs:s?.jobs,layout:s?.layout,hand:s?.hands,soda:s?.soda,wok:s?.wok,errors}));
  await sleep(22);
 }
}
const at=(s,x,y)=>s.positions[0].x===x&&s.positions[0].y===y;
async function relocate(key,x,y){
 send('relocate',{key,x,y,rotation:0,revision:s.revision});
 await until(q=>q.layout[key]?.x===x&&q.layout[key].y===y,'relocate '+key);
}
async function move(x,y){send('move',{x,y});await until(q=>at(q,x,y),'move '+x+','+y);}
async function turn(dx,dy,dir){send('turn',{dx,dy});await until(q=>q.positions[0].dir===dir,'face '+dir);}
async function visit(key,pred){send('visit',{station:key});await until(pred,'visit '+key);}
async function fromSide(key,x,y,dir,pred){
 assert(at(s,x,y),key+' test did not start on the requested side');
 const start=trace.length;
 await visit(key,q=>pred(q)&&q.positions[0].dir===dir);
 assert(trace.slice(start).every(q=>at(q,x,y)),key+' rerouted around the fixture');
}
try{
 send('create',{mode:'solo'});await until(q=>q.phase==='closed','created');
 await relocate('rice',3,3);await relocate('sink',4,3);
 await relocate('soda',10,2);await relocate('scoop',6,3);
 send('open');await until(q=>q.phase==='open','open');

 // A back-row bay position directly north of the dispenser remains in that bay.
 await move(10,1);await turn(-1,0,'left');
 await fromSide('soda',10,1,'down',q=>q.jobs.soda?.actor===0);
 // Standard pause/resume from the same side still works.
 await turn(0,-1,'up');await until(q=>q.jobs.soda?.actor===null,'soda pause');
 await fromSide('soda',10,1,'down',q=>q.jobs.soda?.actor===0);
 await until(q=>q.soda===1,'soda poured');
 await fromSide('soda',10,1,'down',q=>q.hands[0]==='soda');
 await visit('bin',q=>!q.hands[0]);

 // One step from the north beats a long path to the default south approach.
 await visit('rack',q=>q.hands[0]==='plate');await visit('bin',q=>q.dirtySink===1&&!q.hands[0]);
 await move(4,1);const washStart=trace.length;
 await visit('sink',q=>q.jobs.sink?.actor===0);
 assert(at(s,4,2));assert.equal(s.positions[0].dir,'down');
 assert(trace.slice(washStart).every(q=>at(q,4,1)||at(q,4,2)),'wash detoured to the south');
 await until(q=>q.plates===q.plateLimit,'dish washed');

 // The cooker can be loaded, left unattended, and emptied from the north.
 await visit('riceSupply',q=>q.hands[0]==='raw-grain');await move(6,2);
 await fromSide('scoop',6,2,'down',q=>q.jobs.scoop?.unattended&&!q.hands[0]);
 await move(7,2);await until(q=>q.portions===1,'rice cooked unattended');await move(6,2);
 await fromSide('scoop',6,2,'down',q=>q.hands[0]==='cooked-rice');
 // Wok stages and cooks from the north, including automatic facing on visit.
 await move(3,2);await fromSide('rice',3,2,'down',q=>q.wok.rice&&!q.hands[0]);
 await visit('pantry',q=>q.hands[0]==='raw-veg');await visit('board',q=>q.board.item==='raw-veg');await visit('board',q=>q.board.item==='prep-veg');await visit('board',q=>q.hands[0]==='prep-veg');
 await move(3,2);await fromSide('rice',3,2,'down',q=>q.wok.parts.includes('veg')&&!q.hands[0]);
 await fromSide('rice',3,2,'down',q=>q.jobs.rice?.actor===0);
 await until(q=>q.wok.ready==='rice','rice fried');
 await visit('rack',q=>q.hands[0]==='plate');
 // Test west this time, against the old south-first preference.
 await move(2,3);await fromSide('rice',2,3,'right',q=>q.hands[0]==='plated-rice');
 for(const snap of trace)assert(walkable(snap.positions[0].x,snap.positions[0].y,snap),'movement crossed a blocked cell');
 assert.deepEqual(errors,[]);
 console.log('PASS: nearest north/back-bay approach, no detours when adjacent, context/facing and pauses intact, soda/sink/cooker/wok worked, and no blocked cell entered.');
}finally{ws.close();}
