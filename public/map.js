export const width=12,height=9;
export const tileWidth=1.72,walkSpeed=4.7;
export const stations={pantry:{x:9,y:3},butcher:{x:8,y:3},potatoes:{x:10,y:3},bin:{x:11,y:1},board:{x:7,y:3},sink:{x:0,y:1},rack:{x:2,y:1},burger:{x:4,y:1},pizza:{x:5,y:1},fries:{x:7,y:1},riceSupply:{x:0,y:3},scoop:{x:1,y:1},rice:{x:3,y:1},soda:{x:6,y:1},serve:{x:4,y:5},prepTable:{x:11,y:3},prepTable2:{x:5,y:3},prepTable3:{x:1,y:3}};
export const prepTableKeys=['prepTable','prepTable2','prepTable3'];
export const isPrepTable=key=>prepTableKeys.includes(key);
export const prepSlot=(s,key)=>s.prepTables?.[key]??(key==='prepTable'?s.prepTable:null);
export const baseTables=[[1,7],[6,7]];
export const plots=[[1,5],[6,5],[9,7],[11,7]];
export const id=(x,y)=>y*width+x;
export function objects(s){
 const all={};
 for(const [k,v] of Object.entries(stations)){
  if(s.kitchenRules&&!s.wok&&((k==='butcher'&&!s.machines.includes('burger'))||(k==='potatoes'&&!s.machines.includes('fries'))))continue;
  if(isPrepTable(k)&&!prepSlot(s,k))continue;
  if(k==='riceSupply'&&!s.riceWorkflow)continue;
  if(!['burger','pizza','fries'].includes(k)||s.machines.includes(k))all[k]=v;
 }
 baseTables.forEach(([x,y],i)=>all['base'+i]={x,y});
 plots.forEach(([x,y],i)=>all['plot'+i]={x,y});
 return {...all,...s.layout};
}
export function walkable(x,y,s){
 // Only reserve the wall strip. Empty worktop bays along the back row are floor.
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=width||y<1||y>=height)return false;
 if(y===5 && [0,3,4,5,7,8,11].includes(x))return false; // fixed front bar
 return !Object.values(objects(s)).some(p=>p.x===x&&p.y===y);
}
export function pathTo(start,goal,s,other=null){
 if(!walkable(goal.x,goal.y,s)||(goal.x===other?.x&&goal.y===other?.y))return null;
 const queue=[start],parents=new Map([[id(start.x,start.y),null]]);
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(p.x===goal.x&&p.y===goal.y){
   const route=[];let step=p;
   while(parents.get(id(step.x,step.y))){route.unshift(step);step=parents.get(id(step.x,step.y));}
   return route;
  }
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
   const x=p.x+dx,y=p.y+dy,key=id(x,y);
   if(walkable(x,y,s)&&!(x===other?.x&&y===other?.y)&&!parents.has(key)){parents.set(key,p);queue.push({x,y});}
  }
 }
 return null;
}

export function placement(s,key,x,y,rotation=s.rotations?.[key]){
 if(s.phase!=='closed'||!Object.hasOwn(objects(s),key))return 'ย้ายได้ระหว่างปิดร้านเท่านั้น';
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=width||y<1||y>=height)return 'นอกพื้นที่';
 if(s.dirtySink>0||s.jobs?.sink)return 'ล้างจานค้างก่อนย้ายของ';
 if((y===8 && (x===3||x===4||x===5))||(y===5&&x===2))return 'เว้นทางเข้าร้าน';
 if((x===9||x===10)&&y>=4&&y<=6)return 'เว้นทางหลักสองช่อง';
 if(y===5&&[0,3,4,5,7,8,11].includes(x)&&key!=='serve')return 'ติดเคาน์เตอร์';
 if(s.positions.some(p=>Math.hypot(Math.max(0,Math.abs((p.wx??p.x)-x)-.5)*1.72,Math.max(0,Math.abs((p.wy??p.y)-y)-.5))<.42))return 'มีคนยืนอยู่';
 const next={...s,layout:{...s.layout,[key]:{x,y}},rotations:{...s.rotations,[key]:rotation}},all=objects(next);
 // Reserve unpurchased appliances' home cells so a later purchase stays valid.
 if(Object.entries(stations).some(([k,p])=>!isPrepTable(k)&&k!=='riceSupply'&&!all[k]&&p.x===x&&p.y===y))return 'พื้นที่เครื่องครัว';
 if(Object.entries(all).some(([k,p])=>k!==key&&p.x===x&&p.y===y))return 'ตำแหน่งนี้มีของแล้ว';
 const entry={x:3,y:8};
 for(const p of Object.values(all)){
  if(![[0,1],[0,-1],[1,0],[-1,0]].some(([dx,dy])=>pathTo(entry,{x:p.x+dx,y:p.y+dy},next)))return 'ปิดทางเข้าถึงโต๊ะหรือเครื่องครัว';
 }
 const tables=[all.base0,all.base1,...s.slots.flatMap((kind,i)=>kind==='table'?[all['plot'+i]]:[])];
 if(!tables.every(p=>seatAxis(p,next)))return 'ต้องเข้าถึงเก้าอี้ได้ทั้งสองด้าน';
 for(const p of s.positions)if(!pathTo(entry,p,next))return 'ปิดทางเดินของผู้เล่น';
 return '';
}

export function planPurchase(s,kind,key,x,y,rotation){
 if(s.phase!=='closed')return {error:'ซื้อของได้ตอนปิดกะ'};
 let price,machines=s.machines,slots=s.slots;
 if(['table','gear'].includes(kind)){
  const i=Number(key?.slice(4));
  if(!/^plot[0-3]$/.test(key)||slots[i])return {error:'จุดนี้ซื้อของไปแล้ว'};
  slots=slots.map((old,j)=>j===i?kind:old);price=kind==='table'?40:60;
 }else{
  price=({burger:45,pizza:65,fries:35})[kind];
  if(!Number.isFinite(price)||key!==kind||machines.includes(kind))return {error:'เครื่องนี้ซื้อไม่ได้'};
  machines=[...machines,kind];
 }
 if(s.cash<price)return {error:'เงินในร้านไม่พอ'};
 const next={...s,machines,slots},error=placement(next,key,x,y,rotation);
 if(error)return {error};
 return {price,machines,slots};
}
export function seatAxis(p,s){
 const key=Object.entries(objects(s)).find(([,q])=>q.x===p.x&&q.y===p.y)?.[0];
 const rotation=s.rotations?.[key];
 const axes=rotation===undefined?[[0,1],[1,0]]:rotation%2?[[1,0]]:[[0,1]];
 for(const [dx,dy] of axes){
  const sides=[-1,1].map(sign=>({x:p.x+sign*dx,y:p.y+sign*dy}));
  if(sides.every(q=>pathTo({x:3,y:8},q,s)))return {dx,dy};
 }
 return null;
}
