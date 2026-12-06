import {customerMenu,selectCustomerDish,dishes,matchesDish,canServeSplitDrink,guestWantsDrink,rushOrder,rushSpawnTicks,orderTime} from './public/menu.js';
import {pathTo,plots,baseTables,objects} from './public/map.js';
const entrance={x:3,y:8},waiting={x:4,y:8};
const sidewalkY=9,queueMax=7;
const line=s=>s.guests.filter(g=>g.phase==='waiting').sort((a,b)=>a.id-b.id);
function syncLine(s){
 const offset=s.guests.some(g=>g.phase==='following'&&g.y===sidewalkY&&g.x===entrance.x)?1:0;let changed=false;
 line(s).forEach((g,i)=>{const x=entrance.x+i+offset;if(g.x!==x||g.y!==sidewalkY||g.queueIndex!==i){Object.assign(g,{x,y:sidewalkY,queueIndex:i});changed=true;}});return changed;
}
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const tablesFor=s=>{const all=objects(s);return [all.base0,all.base1,...plots.flatMap((_,i)=>s.slots[i]==='table'?[all['plot'+i]]:[])];};
function arrive(s){
 const party=(s.party||0)+1;s.party=party;
 const count=s.mode!=='solo'&&party%5===0&&(!s.outdoorQueue||line(s).length<queueMax-1)?2:1;
 for(let member=0;member<count;member++){const id=++s.visitors;s.guests.push({id,party,member,count,phase:s.outdoorQueue?'waiting':'arriving',...entrance,...(s.outdoorQueue?{x:entrance.x+line(s).length,y:sidewalkY,queueIndex:line(s).length}:{}),table:null,chair:null,patience:s.mode==='solo'?45:24,clock:0,guide:null});}
}
export function openDining(s){s.visitors=0;s.party=0;s.guests=[];s.spawnClock=0;s.lost=0;arrive(s);if(s.outdoorQueue){arrive(s);arrive(s);syncLine(s);}}
const mealDurationMs=1500;
function completeService(s,g,now){
 g.phase='bill';s.served++;
 if(s.autoDiningPay)g.paysAt=Math.max(now+220,(g.foodAt??now)+mealDurationMs);
}
function settleGuest(s,g){
 if(g.phase!=='bill'||g.table==null)return false;
 const price=dishes[g.dish].price+(guestWantsDrink(s,g)?9:0)+2*s.slots.filter(x=>x==='table').length;
 s.cash+=price;s.sales+=price;s.dirtyTables.push(g.table);
 g.mood='happy';g.phase='leaving';g.table=null;delete g.paysAt;return true;
}
function advance(s,g,tables,now){
 if(s.outdoorQueue&&g.y===sidewalkY){
  if(g.phase==='following'){if(g.x>entrance.x){g.x--;return true;}if(g.x<entrance.x){g.x++;return true;}if((s.positions[g.guide]?.x===3&&s.positions[g.guide]?.y===8)||s.guests.some(q=>q!==g&&q.phase==='following'&&q.x===3&&q.y===8))return false;g.y=8;return true;}
  if(g.phase==='leaving'){if(g.x<11){g.x++;return true;}s.guests=s.guests.filter(q=>q!==g);return true;}
 }
 let target;
 switch(g.phase){
  case 'arriving':target=waiting;break;
  case 'leaving':target={x:5,y:8};break;
  case 'following':target=s.positions[g.guide];break;
  case 'bill':return s.autoDiningPay&&now>=(g.paysAt??Infinity)&&settleGuest(s,g);
  case 'waiting':case 'ordered':
   if(s.outdoorQueue&&g.phase==='waiting'&&g.queueIndex>0)return false;
   if(++g.clock<8)return false;
   g.clock=0;
   if(--g.patience<=0){
    if(s.serviceSplit&&g.phase==='ordered'&&g.foodServed&&g.table!=null)s.dirtyTables.push(g.table);
    g.mood='sad';g.phase='leaving';g.table=null;s.lost++;
   }
   return true;
  default:return false;
 }
 if(g.phase==='following'&&distance(g,target)<=1){
  const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[target.dir];
  const chosen=delta?tables.findIndex(t=>t.x===target.x+delta[0]&&t.y===target.y+delta[1]):-1;
  if(chosen>=0&&chosen!==g.table&&!s.dirtyTables.includes(chosen)){
   const party=s.guests.filter(q=>q.party===g.party&&q.phase==='following');
   const occupied=s.guests.filter(q=>q.party!==g.party&&q.table===chosen).map(q=>q.chair);
   const chairs=[0,1].filter(c=>!occupied.includes(c));
   if(chairs.length>=party.length)party.forEach((q,i)=>{q.table=chosen;q.chair=chairs[i];});
  }
 }
 if(g.phase==='following' && tables[g.table]&&distance(target,tables[g.table])===1 && distance(g,target)<=1){
  if(s.mixedOrders){
   const orderNo=(s.foodOrderCount||0)+1;
   g.dish=selectCustomerDish(s,orderNo);if(!g.dish)return false;
   s.foodOrderCount=orderNo;
   if(s.rushMenu?rushOrder(orderNo).drink:orderNo%3===0)g.drink='soda';
   if(s.rushMenu)g.orderNo=orderNo;
  }else{
   const menu=customerMenu(s);if(!menu.length)return false;g.dish=menu[(g.id-1)%menu.length];
  }
  const patience=orderTime(s,g.dish,g.orderNo,guestWantsDrink(s,g));
  Object.assign(g,tables[g.table],{phase:'ordered',patience,...(s.rushMenu?{maxPatience:patience}:{}),clock:0});return true;
 }
 if(distance(g,target)===0){
  if(g.phase==='arriving')g.phase='waiting';
  else if(g.phase==='leaving'){if(s.outdoorQueue){g.y=sidewalkY;return true;}s.guests=s.guests.filter(q=>q!==g);}else return false;
  return true;
 }
 const next=pathTo(g,target,s)?.[0];
 if(next){g.x=next.x;g.y=next.y;return true;}
 return false;
}
export function updateCustomer(s,now=Date.now()){
 if(s.phase!=='open')return false;
 const tables=tablesFor(s);let changed=false;
 for(const g of [...s.guests])if(advance(s,g,tables,now))changed=true;
 if(++s.spawnClock>=(s.rushMenu?rushSpawnTicks(s):s.outdoorQueue?(s.mode==='solo'?55:34):(s.mode==='solo'?80:20))&&(s.outdoorQueue?line(s).length<queueMax:!s.guests.some(g=>['arriving','waiting'].includes(g.phase)))){
  s.spawnClock=0;arrive(s);changed=true;
 }
 if(s.outdoorQueue&&syncLine(s))changed=true;
 return changed;
}
export function customerAction(s,seat,targetId=null,tableId=null,now=Date.now()){
 const p=s.positions[seat],tables=tablesFor(s);
 for(const g of s.guests){
  if(tableId!==null||(targetId!==null&&g.id!==targetId)||g.table===null||distance(p,tables[g.table])!==1)continue;
  if(g.phase==='bill'){
   if(s.autoDiningPay)continue;
   return settleGuest(s,g);
  }
  if(g.phase!=='ordered')continue;
  const held=s.hands[seat];
  if(s.serviceSplit){
   const food=!g.foodServed&&held?.startsWith('plated-')&&matchesDish(held.slice(7),g.dish);
   const drink=canServeSplitDrink(s,g,held);
   const bundled=!s.mixedOrders&&guestWantsDrink(s,g)&&!g.foodServed&&held?.startsWith('meal-')&&matchesDish(held.slice(5),g.dish);
   if(!food&&!drink&&!bundled)continue;
   s.hands[seat]=null;s.tickets[seat]=null;
   if(food||bundled){g.foodServed=true;if(s.autoDiningPay)g.foodAt=now;}
   if(drink||bundled)g.drinkServed=true;
   if(g.foodServed&&(!guestWantsDrink(s,g)||g.drinkServed))completeService(s,g,now);
   else{g.patience=Math.max(g.patience,18);g.clock=0;}
   return true;
  }
  if(held?.startsWith('meal-')&&matchesDish(held.slice(5),g.dish)){
   s.hands[seat]=null;s.tickets[seat]=null;completeService(s,g,now);return true;
  }
 }
 const g=(s.outdoorQueue?line(s).slice(0,1):s.guests).find(q=>q.phase==='waiting'&&(targetId===null||q.id===targetId)&&distance(p,q)<=1&&(!s.outdoorQueue||p.x===3&&p.y===8&&p.dir==='down'&&q.y===sidewalkY));
 const dirty=s.dirtyTables.find(i=>(tableId===null||i===tableId)&&distance(p,tables[i])===1);
 if(targetId===null&&dirty!==undefined&&!s.hands[seat]){
  s.dirtyTables.splice(s.dirtyTables.indexOf(dirty),1);s.hands[seat]='dirty';return true;
 }
 if(!g||s.guests.some(q=>q.phase==='following'&&q.guide===seat))return false;
 const group=s.guests.filter(q=>q.party===g.party&&q.phase==='waiting');
 if(group.length!==g.count)return false;
 const choices=tables.map((_,i)=>{
  const taken=s.guests.filter(q=>q.table===i).map(q=>q.chair);
  return {i,free:[0,1].filter(chair=>!taken.includes(chair))};
 }).filter(t=>!s.dirtyTables.includes(t.i)&&t.free.length>=group.length).sort((a,b)=>b.free.length-a.free.length);
 if(!choices.length)return false;
 group.forEach((q,i)=>Object.assign(q,{phase:'following',guide:seat,table:choices[0].i,chair:choices[0].free[i],queueIndex:null}));if(s.outdoorQueue)syncLine(s);return true;
}
