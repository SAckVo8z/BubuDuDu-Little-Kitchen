import assert from 'node:assert/strict';
import {once} from 'node:events';
import {setTimeout as pause} from 'node:timers/promises';
import {WebSocket} from 'ws';
const url=process.env.GAME_WS||'ws://127.0.0.1:8805/play';
async function room(){
 const ws=new WebSocket(url);await once(ws,'open');
 let s,trail=[],errors=[];
 ws.on('message',raw=>{const m=JSON.parse(raw);if(m.error)errors.push(m.error);if(m.state){s=m.state;trail.push({...s.positions[0]});}});
 const send=(type,args={})=>ws.send(JSON.stringify({type,...args}));
 const wait=async(fn)=>{const end=Date.now()+10000;while(!s||!fn(s)){if(errors.length||Date.now()>end)throw Error(JSON.stringify({pos:s?.positions[0],errors}));await pause(22);}};
 const move=async(x,y)=>{send('move',{x,y});await wait(s=>s.positions[0].x===x&&s.positions[0].y===y);};
 send('create',{mode:'solo'});await wait(s=>s.phase==='closed');
 return {ws,send,wait,move,clear:()=>trail.splice(0),path:()=>trail,assertClean:()=>assert.deepEqual(errors,[])};
}
async function adjacent(x,y,dir){
 const r=await room();
 try{
  r.send('relocate',{key:'pantry',x:3,y:3,rotation:0,revision:0});await r.wait(s=>s.layout.pantry?.x===3);
  r.send('open');await r.wait(s=>s.phase==='open');await r.move(x,y);r.clear();
  r.send('visit',{station:'pantry'});await r.wait(s=>s.hands[0]==='raw-veg');
  assert(r.path().every(p=>p.x===x&&p.y===y),'already beside crate: stay there');
  assert.equal(r.path().at(-1).dir,dir,'faces the crate');r.assertClean();
 }finally{r.ws.close();}
}
async function startsFar(){
 const r=await room();
 try{
  r.send('open');await r.wait(s=>s.phase==='open');await r.move(10,1);r.clear();
  r.send('visit',{station:'pantry'});await r.wait(s=>s.hands[0]==='raw-veg');
  const p=r.path().at(-1);assert.deepEqual([p.x,p.y,p.dir],[9,2,'down'],'picks nearest reachable side from up top');
  r.assertClean();
 }finally{r.ws.close();}
}
await Promise.all([adjacent(3,2,'down'),adjacent(3,4,'up'),adjacent(2,3,'right'),adjacent(4,3,'left'),startsFar()]);
console.log('PASS: supply pickup from all four sides without walking; from a distance uses nearest reachable side.');
