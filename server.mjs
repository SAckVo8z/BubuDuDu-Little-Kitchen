import {advanceStations,pauseStation,loadSink,startStation,startWok,startRiceCooker} from './station-jobs.mjs';
import {dishes,available,ingredients,crates,contextAction,wokIngredients,wokDish,matchesDish,stationWokModes,isCleanPlate} from './public/menu.js';
import {openDining,updateCustomer,customerAction} from './customers.mjs';
import {prepTableKeys,prepSlot,stations,pathTo,walkable,objects,placement,seatAxis,planPurchase,tileWidth,walkSpeed} from './public/map.js';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {WebSocketServer, WebSocket} from 'ws';

const rooms = new Map();
const rushBuild=process.env.KITCHEN_RUSH!=='0';
const httpServer = http.createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  if(path==='/kitchen-build'){res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'}).end(rushBuild?'kitchen-rush-1':'kitchen-floor-4');return;}
  if(path==='/prep-version'||path==='/dining-version'){res.writeHead(200,{'Content-Type':'text/plain'}).end('dining');return;}
  const files = {'/':['index.html','text/html'], '/world3d.js':['world3d.js','text/javascript'],'/menu.js':['menu.js','text/javascript'],'/map.js':['map.js','text/javascript'],'/scene.js':['scene.js','text/javascript'],'/game.js':['game.js','text/javascript'], '/theme.css':['theme.css','text/css'],'/style.css':['style.css','text/css']};
  for(const f of ['three.module.js','three.core.js'])files['/vendor/'+f]=['../node_modules/three/build/'+f,'text/javascript'];
  for(const f of ['loaders/GLTFLoader.js','utils/BufferGeometryUtils.js'])files['/vendor/addons/'+f]=['../node_modules/three/examples/jsm/'+f,'text/javascript'];
  for(const who of ['bubu', 'dudu', 'rice-cooker', 'wok', 'soda', 'grill', 'oven', 'fryer', 'washer', 'table-two-seat', 'serving-pass', 'door-entrance', 'door-exit'])files['/models/'+who+'.glb']=['models/'+who+'.glb','model/gltf-binary'];
  for(const name of ['bubu-action.svg', 'bubu-idle-back.svg', 'bubu-idle-left.svg', 'bubu-idle-right.svg', 'bubu-idle.svg', 'bubu-serve.svg', 'bubu-walk-back.svg', 'bubu-walk-left.svg', 'bubu-walk-right.svg', 'bubu-walk.svg', 'bubu-wash.svg', 'carry-burger.svg', 'carry-clean-plate.svg', 'carry-dirty-plate.svg', 'carry-fries.svg', 'carry-pizza.svg', 'carry-rice.svg', 'carry-soda.svg', 'customer-fox-annoyed.svg', 'customer-fox-eat.svg', 'customer-fox-happy.svg', 'customer-fox-idle.svg', 'customer-fox-leave.svg', 'customer-fox-walk.svg', 'customer-rabbit-annoyed.svg', 'customer-rabbit-eat.svg', 'customer-rabbit-happy.svg', 'customer-rabbit-idle.svg', 'customer-rabbit-leave.svg', 'customer-rabbit-walk.svg', 'dudu-action.svg', 'dudu-idle-back.svg', 'dudu-idle-left.svg', 'dudu-idle-right.svg', 'dudu-idle.svg', 'dudu-serve.svg', 'dudu-walk-back.svg', 'dudu-walk-left.svg', 'dudu-walk-right.svg', 'dudu-walk.svg', 'dudu-wash.svg', 'kitchen-scene.svg', 'prop-door-entrance.svg', 'prop-door-exit.svg', 'prop-exterior-tile.svg', 'prop-partition-pass.svg', 'prop-partition-wall.svg', 'prop-planter.svg', 'prop-two-seat-table.svg', 'station-fryer.svg', 'station-grill.svg', 'station-oven.svg', 'station-pass.svg', 'station-rack.svg', 'station-scoop.svg', 'station-soda.svg', 'station-washer.svg', 'station-wok.svg'])files['/art/'+name]=['art/'+name,'image/svg+xml'];
  files['/cutin/dudu-wok-sheet.png']=['cutin/dudu-wok-sheet.png','image/png'];
  files['/cutin/bubu-wok-art.jpeg']=['cutin/bubu-wok-art.jpeg','image/jpeg'];
  if (!Object.hasOwn(files,path)) {res.writeHead(404).end();return;}
  const [name,type] = files[path];
  try {const data=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Referrer-Policy':'no-referrer'}).end(data);}
  catch {res.writeHead(500).end();}
});
const sockets = new WebSocketServer({server:httpServer,path:'/play',maxPayload:1024});
const send=(ws,data)=>{if(ws?.readyState===WebSocket.OPEN) ws.send(JSON.stringify(data));};
const token=()=>randomBytes(18).toString('hex');
const requiredSeats=room=>room.state.mode==='solo'?1:2;
const readyToPlay=room=>room.seats.length===requiredSeats(room)&&room.seats.every(member=>member.ws);
function broadcast(room) {
  const online=room.seats.map(p=>Boolean(p.ws));
  room.seats.forEach((p,i)=>send(p.ws,{state:room.state,code:room.code,seat:i,online,dashRemaining:Math.max(0,(p.dashAt||0)-Date.now())}));
}
// Positions use grid cells for station rules and fractional coordinates for analog movement.
const bodyRadius=.42;
function fits(s,seat,x,y){
 const other=s.positions[1-seat];
 if(other&&Math.hypot(((other.wx??other.x)-x)*tileWidth,(other.wy??other.y)-y)<bodyRadius*2)return false;
 for(let cy=Math.floor(y-.5);cy<=Math.ceil(y+.5);cy++)for(let cx=Math.floor(x-.5);cx<=Math.ceil(x+.5);cx++){
  if(walkable(cx,cy,s))continue;
  const ex=Math.max(0,Math.abs(cx-x)-.5)*tileWidth,ey=Math.max(0,Math.abs(cy-y)-.5);
  if(ex*ex+ey*ey<bodyRadius*bodyRadius)return false;
 }
 return true;
}
function sweep(s,seat,dx,dy){
 const p=s.positions[seat],steps=Math.ceil(Math.hypot(dx*tileWidth,dy)/.08);
 let x=p.wx??p.x,y=p.wy??p.y;
 for(let n=0;n<steps;n++){
  if(fits(s,seat,x+dx/steps,y))x+=dx/steps;
  if(fits(s,seat,x,y+dy/steps))y+=dy/steps;
 }
 p.wx=x;p.wy=y;p.x=Math.round(x);p.y=Math.round(y);
}
const cardinal=(dx,dy)=>Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
function followRoute(room,seat,budget){
 const order=room.orders[seat];if(!order)return null;
 const s=room.state,p=s.positions[seat];let changed=false;
 while(order.route.length&&budget>1e-7){
  const next=order.route[0];
  if(!fits(s,seat,next.x,next.y)){room.orders[seat]=null;return {changed};}
  const x=p.wx??p.x,y=p.wy??p.y,dx=next.x-x,dy=next.y-y;
  const distance=Math.hypot(dx*tileWidth,dy);
  if(distance<1e-7){order.route.shift();continue;}
  const travel=Math.min(distance,budget);
  p.dir=cardinal(dx*tileWidth,dy);p.motion='walk';
  sweep(s,seat,dx*travel/distance,dy*travel/distance);
  const moved=Math.hypot((p.wx-x)*tileWidth,p.wy-y);
  changed ||= moved>1e-7;
  if(moved<travel-1e-6){room.orders[seat]=null;return {changed};}
  budget-=travel;
  if(travel>=distance-1e-7){p.wx=p.x=next.x;p.wy=p.y=next.y;order.route.shift();}
 }
 if(order.route.length)return {changed};
 room.orders[seat]=null;
 if(!order.action)return {changed:true};
 const target=objects(s)[order.action];
 p.dir=target.x>p.x?'right':target.x<p.x?'left':target.y>p.y?'down':'up';
 const error=contextual(s,seat,order.action);
 return {changed:true,error,reaction:error?null:order.action};
}
const emptyWok=()=>({parts:[],ready:null,mode:'rice',rice:false});
const emptyPrepTables=()=>Object.fromEntries(prepTableKeys.map(key=>[key,{item:null,ticket:null}]));
const emptyBoard=()=>({item:null,startedAt:0,readyAt:0,by:null});
function boardUse(s,seat,input){
 const b=s.board,held=s.hands[seat];
 if(input==='drop' && !b.item && /^(raw|prep)-(veg|meat|potato)$/.test(held)){
  b.item=held;s.hands[seat]=null;return '';
 }
 if(input==='pickup' && !held && b.item && !b.readyAt){
  s.hands[seat]=b.item;b.item=null;return '';
 }
 if(input==='action'){
  if(held)return boardUse(s,seat,'drop');
  if(!b.item)return 'หยิบวัตถุดิบจากลังก่อน';
  if(b.item.startsWith('prep-'))return boardUse(s,seat,'pickup');
  if(!b.readyAt){b.by=seat;b.startedAt=Date.now();b.readyAt=b.startedAt+850;return '';}
 }
 return b.readyAt?'กำลังซอยวัตถุดิบ':'ตรวจของในมือและบนเขียง';
}
function takeOrReturnRackPlate(s,seat){
 const hand=s.hands[seat];
 if(isCleanPlate(hand)){
  if(s.plateLimit!=null&&s.plates>=s.plateLimit)return 'ชั้นวางจานเต็ม';
  s.plates++;s.hands[seat]=s.tickets[seat]=null;return '';
 }
 if(hand||!s.plates)return 'ต้องมีมือว่างและจานสะอาด';
 s.hands[seat]='plate';s.plates--;return '';
}
function takeWashedPlate(s,seat){
 if(!s.manualPlateReturn||s.hands[seat]||!(s.cleanSink>0))return 'ยังไม่มีจานล้างแล้วหรือมือไม่ว่าง';
 s.cleanSink--;s.hands[seat]='washed-plate';s.tickets[seat]=null;return '';
}
export function act(s,seat,action,slot) {
  if(Object.hasOwn(stations,action)){
    const t=objects(s)[action],p=s.positions[seat];if(!t)return 'ต้องซื้อเครื่องก่อน';
    if(Math.abs(t.x-p.x)+Math.abs(t.y-p.y)!==1)return 'เดินเข้าใกล้สถานีก่อน';
  }
  if(s.phase==='end') return 'ร้านปิดถาวรแล้ว';
  if(action==='open' && s.phase==='closed') {
    s.phase='open';s.board=emptyBoard();if(s.wok)s.wok=emptyWok();openDining(s);s.day++;s.portions=0;s.rice=0;s.soda=0;s.power=0;s.served=0;s.sales=0;s.cost=0;
  } else if(action==='buyMachine' && s.phase==='closed'){
    const d=Object.hasOwn(dishes,slot)?dishes[slot]:null;
    if(!d?.tool||s.machines.includes(slot)||s.cash<d.buy)return 'ซื้อเครื่องนี้ไม่ได้';
    s.cash-=d.buy;s.machines.push(slot);s.revision++;
  } else if(s.phase==='open'&&Object.hasOwn(crates,action)){
    if(s.hands[seat])return 'ถือของได้ครั้งละหนึ่งชิ้น';
    const ingredient=crates[action];
    s.hands[seat]='raw-'+ingredient;
  } else if(s.phase==='open'&&action==='board'){
    return boardUse(s,seat,'action');
  } else if(action==='rack'&&(s.phase==='open'||s.phase==='closed'&&isCleanPlate(s.hands[seat]))){
    return takeOrReturnRackPlate(s,seat);
  } else if(action==='sink'||(s.phase==='open'&&(action==='soda'||Object.hasOwn(dishes,action)))){
    if(action==='sink'){
     if(s.manualPlateReturn&&s.cleanSink>0&&!s.hands[seat])return takeWashedPlate(s,seat);
     if(s.batchSink&&!s.jobs.sink&&s.hands[seat])return loadSink(s,seat);
    }
    return startStation(s,seat,action);
  } else if(action==='swap'&&s.mode!=='solo') s.chef=1-s.chef;
  else if(s.phase==='open' && action==='scoop' && seat===s.chef && !s.riceWorkflow) {
    s.portions++;
  } else if(action==='close' && s.phase==='open') {
    const looseItems=[...s.hands,s.tray,...prepTableKeys.map(key=>prepSlot(s,key)?.item)];
    if(s.manualPlateReturn){
     const ready=(s.cleanSink||0)+looseItems.filter(x=>x==='washed-plate').length;
     s.cleanSink=s.batchSink?Math.min(3,ready):ready;
     if(s.batchSink&&ready>3)s.dirtySink+=ready-3;
    }
    s.dirtySink+=(s.jobs.sink?(s.jobs.sink.count||1):0)+s.dirtyTables.length+s.guests.filter(g=>g.phase==='bill'||s.serviceSplit&&g.phase==='ordered'&&g.foodServed).length+looseItems.filter(x=>x==='dirty'||x==='plate'||/^(meal|plated)-/.test(x)).length;
    s.jobs={};s.board=emptyBoard();s.dirtyTables=[];s.stock={burger:0,pizza:0,fries:0};s.guests=[];s.cash-=30+s.power;s.streak=s.cash<=-100?s.streak+1:0;
    s.hands.fill(null);s.tickets.fill(null);s.trayTicket=null;s.tray=null;if(s.prepTables)s.prepTables=emptyPrepTables();if(s.prepTable)s.prepTable={item:null,ticket:null};if(s.wok)s.wok=emptyWok();s.portions=0;s.phase=s.streak>=2?'end':'closed';s.rice=0;s.soda=0;
  } else if(s.phase==='closed' && ['table','gear'].includes(action) && Number.isInteger(slot) && slot>=0 && slot<s.slots.length && !s.slots[slot]) {
    const price=action==='table'?40:60;
    if(s.cash<price)return 'เงินซื้ออุปกรณ์ไม่พอ';
    if(action==='table' && !seatAxis(objects(s)['plot'+slot],s))return 'ต้องเข้าถึงเก้าอี้ได้ทั้งสองด้าน';
    s.cash-=price;s.slots[slot]=action;if(action==='table'&&s.plateLimit){s.plateLimit++;s.plates++;}s.revision++;
  } else return 'ยังทำรายการนี้ไม่ได้';
  return '';
}
function contextual(s,seat,requested){
 const {key,verb}=contextAction(s,seat,requested),hand=s.hands[seat];
 if(s.phase!=='open' && !(key==='sink'&&(s.dirtySink||s.jobs.sink||(s.manualPlateReturn&&s.cleanSink>0)||(s.batchSink&&s.sinkLoad>0))) && !(s.phase==='closed'&&verb==='rackReturn'))return 'เปิดร้านก่อน';
 switch(verb){
  case 'stationBusy':return 'กำลังทำงาน';
  case 'resumeWork':return startStation(s,seat,key);
  case 'sinkLoad':return loadSink(s,seat);
  case 'washPickup':return takeWashedPlate(s,seat);
  case 'rackReturn':return takeOrReturnRackPlate(s,seat);
  case 'takeDrink':
   if(s.soda<1||(hand&&(s.serviceSplit||!hand.startsWith('plated-'))))return 'ถือของเต็มมือ';
   s.soda--;s.hands[seat]=hand?hand.replace('plated-','meal-'):'soda';return '';
  case 'pairDrink':{
   const dish=hand==='soda'?s.tray:hand;
   if(!dish?.startsWith('plated-')||!(hand==='soda'||s.tray==='soda'))return 'ต้องมีจานอาหารกับโซดา';
   if(hand==='soda')s.tickets[seat]=s.trayTicket;
   s.hands[seat]=dish.replace('plated-','meal-');s.tray=s.trayTicket=null;return '';
  }
  case 'viewOrder':return '';
  case 'occupied':return 'เคาน์เตอร์มีของวางอยู่';
  case 'clear':return customerAction(s,seat,null,Number(key.slice(6)))?'':'ไม่มีจานใช้แล้ว';
  case 'guest': return customerAction(s,seat,Number(key.slice(6)))?'':'ตรวจอาหารบนถาดและโต๊ะที่สั่ง';
  case 'boardDrop':return boardUse(s,seat,'drop');
  case 'boardPick':return boardUse(s,seat,'pickup');
  case 'busy':return 'กำลังซอยวัตถุดิบ';
  case 'prepDrop':{
   const slot=prepSlot(s,key);if(!slot||!hand||slot.item)return 'โต๊ะพักของเต็ม';
   slot.item=hand;slot.ticket=s.tickets[seat];s.hands[seat]=s.tickets[seat]=null;return '';
  }
  case 'prepPick':{
   const slot=prepSlot(s,key);if(hand||!slot?.item)return 'ไม่มีของให้หยิบหรือมือไม่ว่าง';
   s.hands[seat]=slot.item;s.tickets[seat]=slot.ticket;slot.item=slot.ticket=null;return '';
  }
  case 'trayDrop':
   if(s.tray)return 'เคาน์เตอร์มีของวางอยู่';
   s.tray=hand;s.trayTicket=s.tickets[seat];s.hands[seat]=s.tickets[seat]=null;return '';
  case 'trayPick':
   if(!s.tray)return 'เคาน์เตอร์ว่าง';
   s.hands[seat]=s.tray;s.tickets[seat]=s.trayTicket;s.tray=s.trayTicket=null;return '';
  case 'riceHuskCook':return startRiceCooker(s,seat);
  case 'ricePickup':
   if(hand||s.portions<1)return 'ยังไม่มีข้าวสุกหรือมือไม่ว่าง';
   s.portions--;s.hands[seat]='cooked-rice';return '';
  case 'wokAddRice':
   if(!s.riceWorkflow||hand!=='cooked-rice'||s.wok.rice||s.wok.ready||s.jobs.rice)return 'ใส่ข้าวไม่ได้ตอนนี้';
   s.wok.rice=true;
   s.wok.mode=s.rushMenu&&wokDish(s.wok.parts,'curry')&&s.guests.some(g=>g.phase==='ordered'&&!g.foodServed&&g.dish==='beefCurryRice')?'curry':'rice';
   s.wok.manual=!s.rushMenu;s.hands[seat]=null;return '';
  case 'wokNeedsRice':return 'หุงข้าวแล้วหยิบข้าวสุกมาใส่กระทะก่อน';
  case 'wokAdd':{
   const kind=hand?.slice(5);
   if(!hand?.startsWith('prep-')||!wokIngredients.includes(kind)||s.wok.ready||s.jobs.rice||s.wok.parts.includes(kind))return 'ใส่วัตถุดิบนี้ไม่ได้';
   s.wok.parts.push(kind);
   if(s.wok.mode!==undefined){
    const modes=s.rushMenu?stationWokModes(s).map(([id])=>id):s.wok.rice?['rice']:['rice','pan','soup','stew'];
    if(!s.wok.manual||!modes.includes(s.wok.mode)||!wokDish(s.wok.parts,s.wok.mode)){
     s.wok.manual=false;
     const choices=modes.filter(mode=>wokDish(s.wok.parts,mode));
     const ordered=s.guests.find(g=>g.phase==='ordered'&&!g.foodServed&&choices.some(mode=>matchesDish(wokDish(s.wok.parts,mode),g.dish)));
     s.wok.mode=choices.find(mode=>ordered&&matchesDish(wokDish(s.wok.parts,mode),ordered.dish))||(choices.includes('stew')?'stew':choices.includes('pan')?'pan':s.mixedOrders&&choices.includes('soup')?'soup':'rice');
    }
   }
   s.hands[seat]=null;return '';
  }
  case 'wokCook':return startWok(s,seat);
  case 'wokDuplicate':return 'ใส่วัตถุดิบนี้ในกระทะแล้ว';
  case 'wokWait':return 'ใช้จานตักอาหารที่สุกออกก่อน';
  case 'wokInvalid':return 'เอาวัตถุดิบที่ซอยแล้วมาใส่ก่อน';
  case 'plate':{
   const dish=key==='rice'&&s.wok?s.wok.ready:key;
   const order=s.guests.find(g=>g.phase==='ordered'&&matchesDish(dish,g.dish)&&!s.tickets.includes(g.id)&&s.trayTicket!==g.id);
   const stock=key==='rice'?s:s.stock;
   if(!dish||!stock[key])return 'ยังไม่มีอาหารสุกที่สถานีนี้';
   stock[key]--;if(key==='rice'&&s.wok)s.wok=emptyWok();s.hands[seat]='plated-'+dish;s.tickets[seat]=order?.id??null;return '';
  }
  case 'discard':
   if(!hand)return 'มือว่าง';
   if(['dirty','plate','washed-plate'].includes(hand)||/^(meal|plated)-/.test(hand))s.dirtySink++;
   s.hands[seat]=s.tickets[seat]=null;return '';
  case 'none':return 'เดินเข้าใกล้จุดทำงาน';
  default:return act(s,seat,key);
 }
}
sockets.on('connection',(ws,req)=>{
  if(req.headers.origin) {
    try {if(new URL(req.headers.origin).host!==req.headers.host) throw Error();}
    catch {ws.close(1008);return;}
  }
  let room,seat;
  ws.on('error',()=>{});
  ws.on('message',raw=>{
    let m;
    try {m=JSON.parse(raw);} catch{return;}
    if(!m || typeof m!=='object')return;
    const error=text=>send(ws,{error:text});
    if(!room) {
      let r=rooms.get(m.code);
      if(m.type==='choices'){
        const occupied=r?.state.characters||[];
        send(ws,{choices:{code:m.code,occupied,full:!!r&&r.seats.length>=requiredSeats(r)}});return;
      }
      if(m.character!==undefined&&!['bubu','dudu'].includes(m.character))return error('เลือก Bubu หรือ Dudu');
      if(m.type==='create') {
        let code; do {code=randomBytes(4).toString('hex').toUpperCase();} while(rooms.has(code));
        r={code,orders:[null,null],seats:[],state:{phase:'closed',jobs:{},day:0,cash:200,board:emptyBoard(),focuses:[null,null],chef:0,streak:0,layout:{},revision:0,machines:[],stock:{burger:0,pizza:0,fries:0},plates:3,plateLimit:3,serviceSplit:true,orderFoodOnly:true,mixedOrders:true,...(rushBuild?{rushMenu:true}:{}),cookingCutin:true,riceWorkflow:true,manualPlateReturn:true,batchSink:true,sinkLoad:0,autoDiningPay:true,cleanSink:0,dirtySink:0,dirtyTables:[],hands:[null,null],tickets:[null,null],trayTicket:null,tray:null,prepTables:emptyPrepTables(),portions:0,rice:0,wok:emptyWok(),kitchenRules:true,outdoorQueue:true,soda:0,power:0,served:0,sales:0,cost:0,slots:[null,null,null,null],positions:[{x:2,y:3,dir:'down'},{x:5,y:6,dir:'up'}]}};
        r.state.mode=m.mode==='solo'?'solo':'coop';r.state.characters=[];
        if(r.state.mode==='solo')r.state.positions.length=1;
        rooms.set(code,r);
      } else if(!r || !['join','resume'].includes(m.type))return error('ไม่พบห้องนี้');
      if(m.type==='resume') {
        seat=r.seats.findIndex(p=>p.key===m.key);
        if(seat<0)return error('กู้ที่นั่งไม่ได้');
        r.seats[seat].ws?.close();
      } else {
        if(r.seats.length>=requiredSeats(r))return error('ห้องนี้มีผู้เล่นครบแล้ว');
        const available=['bubu','dudu'].filter(c=>!r.state.characters.includes(c));
        const chosen=m.character??available[0];
        if(!available.includes(chosen)){send(ws,{choices:{code:m.code,occupied:r.state.characters,full:false}});return error('เพื่อนเลือกตัวนี้แล้ว');}
        r.state.characters.push(chosen);
        seat=r.seats.length;r.seats.push({key:token()});
      }
      room=r;clearTimeout(room.timer);room.seats[seat].ws=ws;
      send(ws,{ticket:room.seats[seat].key,code:room.code});broadcast(room);return;
    }
    if(room.seats[seat].ws!==ws)return;
    if(!readyToPlay(room))return error('รอเพื่อนกลับเข้าห้อง');
    const state=room.state, player=state.positions[seat];
    const all=objects(state),peer=state.positions[1-seat],clear=(x,y)=>walkable(x,y,state)&&!(peer?.x===x&&peer?.y===y);
    if(m.type==='purchase'||m.type==='relocate'){
      if(m.rotation!==undefined&&(!Number.isInteger(m.rotation)||m.rotation<0||m.rotation>3))return error('ทิศวางไม่ถูกต้อง');
      if(typeof m.key!=='string')return error('กรุณาเลือกของ');
    }
    if(m.type==='purchase'){
      if(m.revision!==state.revision)return error('ผังเพิ่งเปลี่ยน กรุณาเลือกอีกครั้ง');
      const plan=planPurchase(state,m.kind,m.key,m.x,m.y,m.rotation);
      if(plan.error)return error(plan.error);
      state.machines=plan.machines;state.slots=plan.slots;state.cash-=plan.price;if(m.kind==='table'&&state.plateLimit){state.plateLimit++;state.plates++;}
      state.layout[m.key]={x:m.x,y:m.y};state.rotations={...state.rotations,[m.key]:m.rotation??0};
      state.revision++;room.orders.fill(null);broadcast(room);return;
    }
    if(m.type==='relocate'){
      if(m.revision!==state.revision)return error('ผังเพิ่งเปลี่ยน กรุณาเลือกอีกครั้ง');
      const err=placement(state,m.key,m.x,m.y,m.rotation);if(err)return error(err);
      state.layout[m.key]={x:m.x,y:m.y};if(m.rotation!==undefined)state.rotations={...state.rotations,[m.key]:m.rotation};state.revision++;room.orders.fill(null);broadcast(room);return;
    }
    if(m.type==='stick'){
     const member=room.seats[seat],vx=m.x,vy=m.y;
     if(!Number.isFinite(vx)||!Number.isFinite(vy)||state.phase==='end')return;
     const size=Math.hypot(vx,vy);
     if(size<.01){member.drive=null;return;}
     player.yaw=Math.atan2(vx,vy);player.dir=cardinal(vx,vy);
     member.drive={x:vx/Math.max(1,size),y:vy/Math.max(1,size),until:Date.now()+300};
     state.focuses[seat]=null;room.orders[seat]=null;broadcast(room);return;
    }
    if(m.type==='dash'){
      const member=room.seats[seat],now=Date.now();
      if(state.phase!=='open'||now<(member.dashAt||0))return;
      const [dx,dy]={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[player.dir];
      if(Number.isFinite(player.yaw)){
       const beforeX=player.wx??player.x,beforeY=player.wy??player.y;
       sweep(state,seat,Math.sin(player.yaw)*2.0/tileWidth,Math.cos(player.yaw)*2.0);
       if(Math.hypot(player.wx-beforeX,player.wy-beforeY)>.01){
        player.motion='dash';member.drive=null;member.dashAt=now+1400;member.dashUntil=now+180;room.orders[seat]=null;broadcast(room);
       }
       return;
      }
      const route=[];
      for(let n=1;n<=2;n++){
        const x=player.x+n*dx,y=player.y+n*dy;
        if(!clear(x,y)||!fits(state,seat,x,y))break;
        route.push({x,y});
      }
      if(route.length){
        member.dashAt=now+1400;member.dashUntil=now+190;room.orders[seat]=null;
        member.drive=null;state.positions[seat]={...route.at(-1),dir:player.dir,motion:'dash'};broadcast(room);
      }
      return;
    }
    if(m.type==='wokMode'){
      if(state.phase!=='open'||state.wok?.mode===undefined||state.jobs.rice||state.wok.ready||(state.rushMenu?!stationWokModes(state).some(([id])=>id===m.mode):!['rice','pan','soup','stew'].includes(m.mode)||(state.riceWorkflow&&state.wok.rice&&m.mode!=='rice')||!wokDish(state.wok.parts,m.mode)))return error('เลือกวิธีปรุงนี้ไม่ได้');
      state.wok.mode=m.mode;state.wok.manual=true;broadcast(room);return;
    }
    if(m.type==='action'){
      const applied=contextAction(state,seat);
      if(m.verb!==undefined&&(m.verb!==applied.verb||(m.target??null)!==(applied.key??null))){broadcast(room);return error('เป้าหมายเปลี่ยนแล้ว');}
      const err=contextual(state,seat);
      if(err)error(err);else {broadcast(room);if(applied.verb==='viewOrder')send(ws,{viewOrder:Number(applied.key.slice(6))});else room.seats.forEach(p=>send(p.ws,{reaction:['guest','clear'].includes(applied.verb)?'service':applied.key,actor:seat}));}
      return;
    }
    if(m.type==='step'||m.type==='turn'){
      if(Date.now()<(room.seats[seat].dashUntil||0)||!Number.isInteger(m.dx)||!Number.isInteger(m.dy)||Math.abs(m.dx)+Math.abs(m.dy)!==1)return;
      const x=player.x+m.dx,y=player.y+m.dy;
      room.orders[seat]=null;state.focuses[seat]=null;room.seats[seat].drive=null;delete player.yaw;
      player.dir=m.dx>0?'right':m.dx<0?'left':m.dy>0?'down':'up';
      const now=Date.now(),member=room.seats[seat];
      if(m.type==='step'&&now>=(member.stepAt||0)&&clear(x,y)&&fits(state,seat,x,y)){player.x=x;player.y=y;player.motion='step';delete player.wx;delete player.wy;member.stepAt=now+105;}
      broadcast(room);return;
    }
    if(m.type==='move'||m.type==='visit'){
      if(Date.now()<(room.seats[seat].dashUntil||0))return;
      const t=Object.hasOwn(stations,m.station)?all[m.station]:null;
      if(m.type==='visit' && !t)return;
      const choices=m.type==='visit'?[[0,m.station==='serve'?-1:1],[-1,0],[1,0],[0,m.station==='serve'?1:-1]].map(([dx,dy])=>({x:t.x+dx,y:t.y+dy})):[{x:m.x,y:m.y}];
      const paths=choices.map(goal=>pathTo(player,goal,state,peer)).filter(Boolean);
      // Any cardinal side can operate a station. A zero-step route keeps the current side;
      // preserve the established side preference only when equal-length routes tie.
      const route=m.type==='visit'
       ?paths.reduce((best,path)=>path.every(p=>fits(state,seat,p.x,p.y))&&(!best||path.length<best.length)?path:best,null)
       :paths[0];
      if(!route)return error('ทางถูกกั้น ลองเดินอ้อมหรือให้เพื่อนขยับ');
      if(Math.hypot(((player.wx??player.x)-player.x)*tileWidth,(player.wy??player.y)-player.y)>1e-7)route.unshift({x:player.x,y:player.y});
      room.seats[seat].drive=null;delete player.yaw;state.focuses[seat]=m.type==='visit'?m.station:null;
      room.orders[seat]={route,action:m.type==='visit'?m.station:null};
      return;
    }
    if(m.type==='close'||m.type==='swap'){
     room.orders.fill(null);room.seats.forEach(member=>{member.drive=null;});
    }
    const err=Object.hasOwn(stations,m.type)?(all[m.type]&&Math.abs(all[m.type].x-player.x)+Math.abs(all[m.type].y-player.y)===1?contextual(state,seat,m.type):act(state,seat,m.type)):act(state,seat,m.type,m.slot);
    if(err)error(err);
    else {
      broadcast(room);
      if(Object.hasOwn(stations,m.type))room.seats.forEach(p=>send(p.ws,{reaction:m.type,actor:seat}));
    }
  });
  ws.on('close',()=>{
    if(!room || room.seats[seat].ws!==ws)return;
    room.orders.fill(null);room.seats[seat].ws=null;
    for(let i=0;i<room.seats.length;i++)pauseStation(room.state,i);
    broadcast(room);
    if(room.seats.every(p=>!p.ws))room.timer=setTimeout(()=>rooms.delete(room.code),600000).unref();
  });
});
let previousTick=performance.now();
setInterval(()=>{
 const now=Date.now(),at=performance.now(),dt=Math.min((at-previousTick)/1000,.08);previousTick=at;
 for(const room of rooms.values()){
  if(!readyToPlay(room))continue;
  let changed=false;const reactions=[],errors=[];
  room.seats.forEach((member,i)=>{
   if(member.dashUntil>now)return;
   const drive=member.drive;
   if(room.state.phase!=='end'&&drive&&drive.until>=now){
    room.state.positions[i].motion='walk';
    sweep(room.state,i,drive.x*walkSpeed*dt/tileWidth,drive.y*walkSpeed*dt);changed=true;
   }
   const result=followRoute(room,i,walkSpeed*dt);
   if(result){
    changed ||= result.changed;
    if(result.error)errors.push([member.ws,result.error]);
    if(result.reaction)reactions.push([result.reaction,i]);
   }
  });
  if(changed)broadcast(room);
  for(const [ws,error] of errors)send(ws,{error});
  for(const [reaction,actor] of reactions)room.seats.forEach(member=>send(member.ws,{reaction,actor}));
 }
},40).unref();
setInterval(()=>{
 for(const room of rooms.values()){
  if(readyToPlay(room)){
   const board=room.state.board;
   const done=board?.readyAt>0&&Date.now()>=board.readyAt;
   if(done){board.item=board.item.replace('raw-','prep-');board.startedAt=board.readyAt=0;board.by=null;}
   const stationsChanged=advanceStations(room.state,Date.now());
   if(updateCustomer(room.state)||done||stationsChanged)broadcast(room);
  }
 }
},135).unref();
httpServer.listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',()=>console.log('Little Kitchen listening',httpServer.address()));
