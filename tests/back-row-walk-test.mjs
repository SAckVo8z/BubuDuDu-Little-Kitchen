import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {once} from 'node:events';
import {WebSocket} from 'ws';
const ws=new WebSocket(process.env.GAME_WS||'ws://127.0.0.1:8804/play');
let state,errors=[];
ws.on('message',raw=>{const m=JSON.parse(raw);if(m.state)state=m.state;if(m.error)errors.push(m.error);});
const send=(type,data={})=>ws.send(JSON.stringify({type,...data}));
const expect=async(f)=>{const end=Date.now()+10000;while(!f(state)){if(Date.now()>end)throw Error(JSON.stringify({pos:state?.positions[0],errors}));await sleep(25);}};
const at=(x,y)=>s=>s?.positions[0].x===x&&s.positions[0].y===y;
try{
 await once(ws,'open');send('create',{mode:'solo'});await expect(s=>s?.phase==='closed');
 send('open');await expect(s=>s?.phase==='open');
 send('move',{x:8,y:1});await expect(at(8,1));
 send('step',{dx:1,dy:0});await expect(at(9,1));
 send('step',{dx:0,dy:-1});await sleep(450);assert(at(9,1)(state),'back wall stays solid');
 send('move',{x:5,y:1});await expect(at(5,1));
 send('step',{dx:1,dy:0});await sleep(450);assert(at(5,1)(state),'soda machine stays solid');
 // Analog movement may approach, but it cannot enter the machine footprint.
 for(let i=0;i<6;i++){send('stick',{x:1,y:0});await sleep(82);}
 send('stick',{x:0,y:0});assert(at(5,1)(state));assert((state.positions[0].wx??5)<5.3);
 console.log('PASS: walk and step through empty rear cells; back wall and soda machine stay solid for keyboard and analog.');
}finally{ws.close();}
