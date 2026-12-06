import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
import {once} from 'node:events';
const url=process.env.GAME_WS||'ws://127.0.0.1:8787/play',sockets=[];
async function client(){const ws=new WebSocket(url);sockets.push(ws);const p={ws,errors:[]};ws.on('message',raw=>{const m=JSON.parse(raw);if(m.state)p.state=m.state;if(m.ticket){p.key=m.ticket;p.code=m.code;}if(m.error)p.errors.push(m.error);if(m.choices)p.choices=m.choices;});await once(ws,'open');return p;}
const send=(p,type,extra={})=>p.ws.send(JSON.stringify({type,...extra}));
async function until(pred,msg){for(let n=0;n<150;n++){if(pred())return;await new Promise(r=>setTimeout(r,20));}throw Error(msg);}
try{
const a=await client(),b=await client();send(a,'create',{character:'dudu'});await until(()=>a.key,'host');
send(b,'choices',{code:a.code});await until(()=>b.choices,'preview');assert.deepEqual(b.choices.occupied,['dudu']);
send(b,'join',{code:a.code,character:'dudu'});await until(()=>b.errors.length,'duplicate chef');assert(!b.key);
send(b,'join',{code:a.code,character:'bubu'});await until(()=>b.key,'join');assert.deepEqual(b.state.characters,['dudu','bubu']);
const buy=(p,kind,key,x,y,rotation=0,rev=p.state.revision)=>send(p,'purchase',{kind,key,x,y,rotation,revision:rev});
async function reject(kind,key,x,y,rotation){const n=a.errors.length,cash=a.state.cash,r=a.state.revision;buy(a,kind,key,x,y,rotation);await until(()=>a.errors.length>n,'reject');assert.equal(a.state.cash,cash);assert.equal(a.state.revision,r);return a.errors.at(-1);}
assert.match(await reject('table','plot2',3,8,1),/เว้นทาง/);assert.match(await reject('table','plot2',7,3,0),/มีของ/);
assert.match(await reject('table','plot2',0,8,1),/เก้าอี้/);
buy(a,'table','plot2',9,7,1);buy(b,'table','plot3',9,7,1);
await until(()=>a.state.revision===1&&b.state.revision===1,'first');await until(()=>[...a.errors,...b.errors].includes('ผังเพิ่งเปลี่ยน กรุณาเลือกอีกครั้ง'),'race');assert.equal(a.state.cash,160);assert.equal(a.state.slots.filter(Boolean).length,1);
for(const [kind,x] of [['pizza',5],['burger',4]]){buy(a,kind,kind,x,1);await until(()=>b.state.machines.includes(kind),'machine');}
assert.equal(b.state.cash,50);assert.match(await reject('gear','plot0',1,5,0),/เงิน/);
const rev=b.state.revision;buy(a,'table','plot0',1,5,0,rev);buy(b,'table','plot1',6,5,0,rev);await until(()=>a.state.revision===rev+1&&b.state.revision===rev+1,'budget race');assert.equal(b.state.cash,10);
assert.match(await reject('fries','fries',7,1,0),/เงิน/);
const oldCash=b.state.cash,rev2=a.state.revision;send(a,'relocate',{key:'pizza',x:5,y:2,rotation:3,revision:rev2});await until(()=>b.state.revision===rev2+1,'relocate');assert.equal(b.state.rotations.pizza,3);assert.equal(b.state.cash,oldCash);
const c=await client();send(c,'resume',{code:a.code,key:a.key,character:'bubu'});await until(()=>c.state,'resume');assert.deepEqual(c.state.characters,['dudu','bubu']);
console.log('PASS: duplicate character rejected, original seat on reconnect, occupied previews, protected entrance, overlap, both seat access, simultaneous spot purchase and simultaneous spend, insufficient cash, 90/270 degree rotation, free appliance relocation.');
}finally{for(const ws of sockets)ws.close();}
