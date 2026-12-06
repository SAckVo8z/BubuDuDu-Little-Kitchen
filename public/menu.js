import {objects,stations,isPrepTable,prepSlot} from './map.js';
export const dishes={
 rice:{ingredient:'veg',label:'ข้าวผัด',cost:8,power:2,price:20},
 burger:{ingredient:'meat',label:'เบอร์เกอร์',tool:'เตาย่าง',buy:45,cost:9,power:3,price:25},
 pizza:{ingredient:'veg',label:'พิซซ่า',tool:'เตาอบ',buy:65,cost:12,power:4,price:32},
 fries:{ingredient:'potato',label:'เฟรนช์ฟรายส์',tool:'หม้อทอด',buy:35,cost:4,power:2,price:14}
};
// Canonical order is independent of which chef adds toppings first.
export const wokIngredients=['veg','meat','potato'];
const wokRecipes={
 veg:['rice','ข้าวผัดผัก'],
 meat:['riceMeat','ข้าวผัดเนื้อ'],
 potato:['ricePotato','ข้าวผัดมันฝรั่ง'],
 'veg+meat':['riceVegMeat','ข้าวผัดผักเนื้อ'],
 'veg+potato':['riceVegPotato','ข้าวผัดผักมัน'],
 'meat+potato':['riceMeatPotato','ข้าวผัดเนื้อมัน'],
 'veg+meat+potato':['riceMix','ข้าวผัดรวม']
};
for(const [recipe,[id,label]] of Object.entries(wokRecipes)){
 const parts=recipe.split('+');
 dishes[id]={station:'rice',ingredient:parts[0],ingredients:parts,label,cost:8+(parts.length-1)*3,power:2,price:20+(parts.length-1)*7};
}

const alternateRecipes={
 pan:{veg:'vegStir',meat:'steak',potato:'wokFries','veg+meat':'beefVegStir','meat+potato':'beefPotatoStir'},
 soup:{veg:'vegSoup','veg+potato':'vegPotatoSoup'},
 stew:{'veg+meat+potato':'beefStew'}, curry:{'meat+potato':'beefCurryRice'}
};
for(const [id,label,ingredients,style,cost,price,servesAs] of [
 ['beefVegStir','เนื้อผัดผัก',['veg','meat'],'pan',11,28],
 ['beefPotatoStir','เนื้อผัดมันฝรั่ง',['meat','potato'],'pan',12,29],
 ['vegStir','สลัดผัก',['veg'],'pan',6,19],
 ['steak','สเต๊กทอดกระทะ',['meat'],'pan',10,27],
 ['wokFries','เฟรนช์ฟรายส์',['potato'],'pan',4,14,'fries'],
 ['vegSoup','ซุปผัก',['veg'],'soup',7,20],
 ['vegPotatoSoup','ซุปผักมันฝรั่ง',['veg','potato'],'soup',10,25],
 ['beefStew','สตูเนื้อผักมันฝรั่ง',['veg','meat','potato'],'stew',15,34],
 ['beefCurryRice','ข้าวแกงกะหรี่เนื้อ',['meat','potato'],'curry',18,40]
])dishes[id]={station:'rice',ingredient:ingredients[0],ingredients,label,style,cost,power:2,price,servesAs};
const signature=parts=>wokIngredients.filter(kind=>parts.includes(kind)).join('+');
export function wokDish(parts,style='rice'){
 const key=signature(parts);
 return (style==='rice'?wokRecipes[key]?.[0]:alternateRecipes[style]?.[key])??null;
}
export const wokModes=(parts,mixedOrders=true)=>[['rice','ข้าวผัด'],['pan',signature(parts)==='veg'?'ทำสลัด':'ผัด / ทอด'],['soup','ต้มซุป'],['stew','ตุ๋นสตู']].filter(([id])=>wokDish(parts,id)&&(mixedOrders||wokDish(parts,id)!=='beefPotatoStir'));
export const usesCookedRice=id=>dishes[id]?.station==='rice'&&(!dishes[id].style||dishes[id].style==='curry');
export function stationWokModes(s){
 const modes=wokModes(s.wok.parts,!!s.mixedOrders).filter(([id])=>(s.riceWorkflow||id!=='stew')&&(!s.wok.rice||id==='rice'));
 if(s.rushMenu&&s.wok.rice&&wokDish(s.wok.parts,'curry'))modes.push(['curry','ทำแกงกะหรี่']);
 return modes;
}
export const matchesDish=(made,ordered)=>made===ordered||dishes[made]?.servesAs===ordered;

export const available=s=>['rice',...Object.keys(dishes).filter(k=>dishes[k].tool&&s.machines.includes(k)),...(s.wok?Object.values(wokRecipes).slice(1).map(([id])=>id):[]),...(s.wok?.mode!==undefined?['vegStir','beefVegStir','steak','vegSoup','vegPotatoSoup',...(s.mixedOrders?['beefPotatoStir']:[]),...(s.riceWorkflow?['beefStew',...(s.rushMenu?['beefCurryRice']:[])]:[]),...(!s.machines.includes('fries')?['fries']:[])]:[])];

export const ingredients={veg:{icon:'🥬',name:'ผัก'},meat:{icon:'🥩',name:'เนื้อ'},potato:{icon:'🥔',name:'มันฝรั่ง'},grain:{icon:'🌾',name:'ข้าวสาร'}};
export const heldLabel=id=>id==='raw-grain'?'ข้าวสาร':id==='cooked-rice'?'ข้าวสุก':/^(raw|prep)-/.test(id)?ingredients[id.split('-')[1]].name+(id.startsWith('prep-')?'ซอยแล้ว':'ดิบ'):id?.startsWith('plated-')?'จาน'+dishes[id.slice(7)].label:id?.startsWith('meal-')?'ถาดอาหาร '+dishes[id.slice(5)].label:({portions:'ข้าว',rice:'ข้าวผัด',soda:'โซดา',plate:'จานสะอาด','washed-plate':'จานล้างแล้ว',dirty:'จานใช้แล้ว'}[id]||dishes[id]?.label||'มือว่าง');
export const isCleanPlate=id=>id==='plate'||id==='washed-plate';

export const crates={pantry:'veg',butcher:'meat',potatoes:'potato',riceSupply:'grain'};
export const dishIcon={burger:'🍔',pizza:'🍕',fries:'🍟',wokFries:'🍟',steak:'🥩',beefStew:'🍲',beefVegStir:'🥩',beefPotatoStir:'🥔',vegStir:'🥬',vegSoup:'🥣',vegPotatoSoup:'🥣',...Object.fromEntries(Object.values(wokRecipes).map(([id])=>[id,'🍚']))};
// Both the action button and the authoritative dispatcher use this resolver.
export const guestWantsDrink=(s,g)=>s.mixedOrders?g.drink==='soda':!s.orderFoodOnly;
export const canServeSplitDrink=(s,g,held)=>guestWantsDrink(s,g)&&g.phase==='ordered'&&!g.drinkServed&&held==='soda'&&(s.mixedOrders||s.serviceAnyOrder||!!g.foodServed);
export function contextAction(s,i,requested=null){
 const pos=s.positions[i],all=objects(s),hand=s.hands[i];
 const dir={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[pos.dir]||[0,1];
 const facing=p=>p&&p.x===pos.x+dir[0]&&p.y===pos.y+dir[1];
 const key=Object.keys(stations).find(k=>facing(all[k]));
 const result=(verb,label,icon,target)=>({verb,label,icon,key:target??null});
 if(requested&&requested!==key)return result('none','หันหาเป้า','✦',null);
 const guests=(s.guests||[]).filter(g=>facing(g)&&['waiting','ordered','bill'].includes(g.phase)&&(!s.outdoorQueue||g.phase!=='waiting'||g.queueIndex===0&&pos.x===3&&pos.y===8&&pos.dir==='down'));
 const matchingFood=g=>g.phase==='ordered'&&!g.foodServed&&
  (hand?.startsWith('plated-')&&matchesDish(hand.slice(7),g.dish)||
   !s.mixedOrders&&guestWantsDrink(s,g)&&hand?.startsWith('meal-')&&matchesDish(hand.slice(5),g.dish));
 const matchingDrink=g=>canServeSplitDrink(s,g,hand);
 const guest=(s.serviceSplit&&guests.find(g=>matchingFood(g)||matchingDrink(g)))||guests.find(g=>g.id===s.tickets[i])||guests.find(g=>g.phase==='bill')||guests[0];
 if(guest){
  const gkey='guest-'+guest.id;
  if(guest.phase==='bill')return s.autoDiningPay?result('viewOrder','ลูกค้ากำลังกิน','♡',gkey):result('guest','คิดเงิน','฿',gkey);
  if(guest.phase==='ordered'){
   if(s.serviceSplit){
    if(matchingFood(guest))return result('guest','เสิร์ฟอาหาร','♨',gkey);
    if(matchingDrink(guest))return result('guest','เสิร์ฟโซดา','🥤',gkey);
    const wantsDrink=guestWantsDrink(s,guest);
    if(guest.foodServed&&wantsDrink)return result('viewOrder','รอโซดา','🥤',gkey);
    return result('viewOrder',hand==='soda'?(!wantsDrink?'โต๊ะนี้ไม่สั่งน้ำ':guest.drinkServed?'ส่งโซดาแล้ว':'เสิร์ฟอาหารก่อน'):hand?.startsWith('plated-')?'เมนูไม่ตรง':guest.drinkServed?'รออาหาร':'ดูบิลอาหาร','♨',gkey);
   }
   if(hand?.startsWith('meal-')&&matchesDish(hand.slice(5),guest.dish))return result('guest','เสิร์ฟ','♨',gkey);
   if(hand?.startsWith('plated-')&&matchesDish(hand.slice(7),guest.dish))return result('viewOrder','เติมโซดาก่อน','🥤',gkey);
   return result('viewOrder',hand?.startsWith('meal-')?'เมนูไม่ตรง':'ดูบิล','♨',gkey);
  }
  return result('guest','ต้อนรับ','♡',gkey);
 }
 const tables=[all.base0,all.base1,...s.slots.flatMap((k,j)=>k==='table'?[all['plot'+j]]:[])];
 const dirty=s.dirtyTables.find(t=>facing(tables[t]));
 if(dirty!==undefined&&!hand)return result('clear','เก็บจาน','◎','table-'+dirty);
 const r=(verb,label,icon)=>result(verb,label,icon,key);
 if(key==='bin')return r('discard','ทิ้งของ','♲');
 if(crates[key])return r('takeRaw','หยิบ'+ingredients[crates[key]].name,ingredients[crates[key]].icon);
 if(key==='board'){
  if(s.riceWorkflow&&hand==='raw-grain')return r('none','เอาข้าวสารไปหม้อหุงข้าว','🌾');
  if(hand)return r('boardDrop','วางบนเขียง','↓');
  if(s.board?.readyAt)return r('busy','กำลังซอย','◴');
  if(s.board?.item?.startsWith('prep-'))return r('boardPick','หยิบที่ซอย','✋');
  return r('chop',s.board?.item?'ซอย':'เอาของดิบมา',s.board?.item?'🔪':'🥬');
 }
 if(isPrepTable(key)){
  const stored=prepSlot(s,key)?.item;
  if(hand&&stored)return r('occupied','โต๊ะพักของเต็ม','×');
  return hand?r('prepDrop','วางของ','↓'):r('prepPick',stored?'หยิบของ':'โต๊ะพักของว่าง','✋');
 }
 if(key==='serve'&&!s.serviceSplit&&((hand==='soda'&&s.tray?.startsWith('plated-'))||(s.tray==='soda'&&hand?.startsWith('plated-'))))return r('pairDrink','จัดชุดเสิร์ฟ','🥤');
 if(key==='serve'&&hand&&s.tray)return r('occupied','ที่วางเต็ม','×');
 if(key==='serve')return hand?r('trayDrop','วางของ','↓'):r('trayPick','หยิบของ','✋');
 if(key==='scoop'&&s.riceWorkflow){
  if(s.jobs?.scoop)return r('stationBusy','กำลังหุงข้าว','◴');
  if(hand==='raw-grain')return s.portions>0?r('occupied','ในหม้อมีข้าวสุกแล้ว','×'):r('riceHuskCook','หุงข้าว','♨');
  if(!hand&&s.portions>0)return r('ricePickup','หยิบข้าวสุก','🍚');
  return r('none',hand?'วางของก่อนหยิบข้าว':'เอาข้าวสารมาหุง','🌾');
 }
 if(key==='sink'&&s.manualPlateReturn&&!hand&&s.cleanSink>0)return r('washPickup','หยิบจานล้างแล้ว','◎');
 if(s.jobs?.[key])return s.jobs[key].actor===null?r('resumeWork','ทำต่อ','↻'):r('stationBusy',s.jobs[key].stage==='loaded'?'กำลังวาง':key==='soda'?'กำลังริน':key==='sink'?'กำลังล้าง':'กำลังปรุง','◴');
 if(key==='soda'&&s.serviceSplit){
  if(hand)return r('none','ต้องมือว่างเพื่อรับโซดา','🥤');
  return s.soda>0?r('takeDrink','หยิบโซดา','🥤'):r('soda','รินโซดา','🥤');
 }
 if(key==='soda'&&s.jobs&&s.soda>0)return r('takeDrink',hand?.startsWith('plated-')?'เติมชุดเสิร์ฟ':'หยิบโซดา','🥤');
 if(key==='sink'){
  if(!s.batchSink)return r('sink','ล้างจาน','≈');
  if(hand==='dirty'||/^(meal|plated)-/.test(hand))return s.sinkLoad>=3?r('occupied','เครื่องเต็ม ล้างจานก่อน','×'):r('sinkLoad','ใส่จานใช้แล้ว','↓');
  if(hand)return r('none','วางของก่อนใช้เครื่องล้าง','◎');
  const count=Math.min(3,(s.sinkLoad||0)+(s.dirtySink||0));
  return count?r('sink','ล้างจาน ('+count+'/3)','≈'):r('none','ใส่จานใช้แล้วก่อน','◎');
 }
 if(key==='rack'){
  if(isCleanPlate(hand))return r('rackReturn','เก็บจานเข้าชั้น','◎');
  return r('rack',s.manualPlateReturn&&!s.plates?'ชั้นวางจานว่าง':'หยิบจาน','◎');
 }
 if(key==='soda')return r('soda',hand?.startsWith('plated-')?'เติมชุดเสิร์ฟ':'กดโซดา','🥤');
 if(key==='scoop')return r('scoop','ตักข้าว','◒');
 if(key==='rice'&&s.wok){
  if(hand==='plate')return r('plate','ตักใส่จาน','◎');
  if(s.wok.ready)return r('wokWait','เอาจานมาตัก','◎');
  if(s.riceWorkflow&&hand==='cooked-rice')return s.wok.rice?r('occupied','ใส่ข้าวแล้ว','×'):r('wokAddRice','ใส่ข้าวสุกลงกระทะ','↓');
  if(hand?.startsWith('prep-')){
   const kind=hand.slice(5);
   if(!wokIngredients.includes(kind))return r('wokInvalid','ใช้วัตถุดิบที่ซอยแล้ว','×');
   if(s.wok.parts.includes(kind))return r('wokDuplicate','ใส่'+ingredients[kind].name+'แล้ว','×');
   return r('wokAdd','ใส่'+ingredients[kind].name,'↓');
  }
  if(!hand&&s.wok.parts.length){
   if(s.riceWorkflow&&usesCookedRice(wokDish(s.wok.parts,s.wok.mode))&&!s.wok.rice)return r('wokInvalid','เอาข้าวสุกมาใส่ก่อน','🍚');
   return r('wokCook',s.wok.mode==='curry'?'ปรุงแกงกะหรี่':s.wok.mode==='stew'?'ตุ๋นสตู':s.wok.mode==='soup'?'ต้มซุป':s.wok.mode==='pan'?'เริ่มผัด / ทอด':'เริ่มผัดข้าว','♨');
  }
  return r('wokInvalid','เอาของที่ซอยมา','♨');
 }
 if(Object.hasOwn(dishes,key))return hand==='plate'?r('plate','ตักใส่จาน','◎'):r(key,({rice:'ผัดข้าว',burger:'ย่าง',pizza:'อบ',fries:'ทอด'})[key],'♨');
 return r('none','ทำงาน','✦');
}
// Original vector drawings, shared by order tickets and the supply-crate signs.
const illustration={
 veg:'<path fill="#609a48" d="M12 30Q5 23 13 15Q12 9 23 10Q29 3 36 10Q46 6 50 16Q58 20 53 32Q52 47 39 53H24Q11 48 12 30Z"/><path d="M15 23Q32 33 45 16Q49 24 46 35Q44 45 33 51Q30 43 21 38Z" fill="#9fca62"/><path d="M25 14Q35 23 33 51M18 27q12 2 15 11m14-11q-10 3-14 11" fill="none" stroke="#dce7a4"/>',
 beefStew:'<path fill="#d4e5b3" d="M5 28q2 24 20 27h14q18-3 20-27Z"/><ellipse fill="#a65e39" cx="32" cy="28" rx="27" ry="11"/><path fill="#6a3829" d="m13 24 12-3 5 7-12 4Zm23 3 10-5 7 5-10 7Z"/><path fill="#efc36a" d="m24 29 8-7 7 6-6 7Z"/><path fill="none" stroke="#9cbb73" d="m15 28 4-4m27 7 5-3m-20 5 5 2"/>',
 beefVegStir:'<ellipse cx="32" cy="39" rx="28" ry="16" fill="#fff5dd"/><path d="M10 35q1-8 9-9-2-8 5-10 5 0 7 7 6-8 12-4 4 2 1 7 10-4 11 5 4 7-5 11-9 7-24 4-12 0-16-11Z" fill="#77a54d"/><path d="m14 33 11-8m22 9 5-5" stroke="#c2d880"/><path d="m16 34 16-10q4-1 6 4l-18 12q-6 0-4-6Zm10 8 19-13q5 0 5 5L32 47q-6 0-6-5Zm12 5 13-9q7 0 4 5l-12 8q-6 0-5-4Z" fill="#ae6544"/><path d="m24 30 3 4m8 1 3 5m7-8 3 4m0 6 3 3" stroke="#673625"/>',
 beefPotatoStir:'<ellipse cx="32" cy="39" rx="28" ry="16" fill="#fff6db"/><path d="m11 29 8-6 8 4-1 9-9 4-7-4Zm16-7 9-5 7 5-3 8-10 2-4-5Zm17 5 8-3 5 6-2 8-10 2-4-5Z" fill="#ffd37b"/><path d="m14 39 19-12q6 0 5 5L19 45q-7 0-5-6Zm14 4 20-13q6 0 5 5L34 49q-6 0-6-6Zm11 5 13-8q5 1 3 5l-11 7q-5 1-5-4Z" fill="#ae6544"/><path d="m23 34 3 4m6-10 3 4m4 5 3 4m6-9 3 4m-2 7 3 3" stroke="#673625"/>',
 beefCurryRice:'<ellipse cx="32" cy="40" rx="29" ry="17" fill="#fff4d7"/><path fill="#b0612e" d="M29 31q7-12 19-7 12 4 10 13-3 14-20 12l-12-5Z"/><path fill="#fff0d3" d="M7 39q1-10 8-12 0-8 8-7 9-1 11 8 6 2 4 11-2 7-15 8Q10 46 7 39Z"/><path fill="#7d412d" d="m37 28 8-2 4 4-5 7-7-3Zm9 13 7-4 3 3-4 5Z"/><path fill="#edb95d" d="m45 31 6-3 5 5-5 5Zm-9 8 6-3 4 5-6 5Z"/><path d="m15 34 3 2m4-9 3 1m-1 11 4 1m2-7 2 1" stroke="#d7b98d"/>',
 riceMix:'<ellipse cx="32" cy="44" rx="28" ry="13" fill="#82b19b"/><ellipse cx="32" cy="41" rx="26" ry="11" fill="#fff8e1"/><path fill="#e9b455" d="M9 39q2-11 12-14 3-8 12-7 8-1 12 8 8 2 10 13-13 12-46 0Z"/><path d="m15 36 5-2m9-9 4 1m1 17 5-2m7-14 3 3m-24 9 3 2m16-2 4-2" stroke="#ffe9aa"/><path d="m18 29 6-2 4 4-4 5-6-2Zm20 7 7-4 4 4-4 4Z" fill="#9a5538"/><path d="m29 31 6-2 3 4-5 3Zm14-3 4-3 4 4-5 3Z" fill="#5e9147"/><path d="m18 38 5-3 5 5-5 3Zm18-13 4-3 4 5-5 3Z" fill="#ffd77e"/>',
 cookedRice:'<path fill="#8db6a4" d="M9 35q3 20 23 20t23-20Z"/><ellipse fill="#fff7df" cx="32" cy="34" rx="23" ry="9"/><path fill="#fff0d0" d="M13 33q1-7 9-10 3-7 10-6 8-1 11 7 6 2 8 9-18 12-38 0Z"/><path d="m20 30 3 1m5-8 3 1m4 8 3 1m4-7 3 2" stroke="#dcc49f"/>',
 meat:'<path fill="#fee8c6" d="m33 35 13-12q4-9 10-6 3 2 1 6 5 0 5 5-2 7-12 5L38 46Z"/><path fill="#bc6350" d="M42 37Q39 50 28 54Q13 60 6 50Q1 40 9 26Q18 15 29 18Q40 19 42 37Z"/><path d="M11 42q4-12 12-14" stroke="#efaa82" fill="none"/>',
 vegStir:'<ellipse fill="#fff7dd" cx="32" cy="42" rx="28" ry="14"/><path fill="#4f8745" d="M28 42Q6 41 9 26q7-4 12 0-2-10 5-13 9 1 10 12 6-8 13-6 7 7 2 14 7 0 6 7-13 10-29 2Z"/><path fill="#78aa52" d="M30 45q-15-1-13-10 3-6 12 0-4-11 4-13 8 0 9 11 9-5 12 2 0 9-13 11Z"/><path d="M29 46q-4-11-15-16m19 15q-2-11 0-17m4 18q4-8 13-10m-20 6-8-3m16 3 2-7m-9-1-5-5" fill="none" stroke="#dae7a4" stroke-width="2.8"/>',
 steak:'<ellipse fill="#fff7dd" cx="32" cy="43" rx="27" ry="12"/><path fill="#9f5036" d="M11 38 Q8 28 20 23Q32 20 44 24Q56 26 55 35Q54 46 40 48L31 44Q16 49 11 38Z"/><path stroke="#643726" d="m22 27-8 12m17-11-9 14m18-14-9 13m17-10-8 10"/><path d="m43 45 7 2 4-7" stroke="#71974c" fill="none"/>',
 vegSoup:'<path fill="#5d9e8a" d="M6 29q1 25 21 27h10q21-2 21-27Z"/><ellipse fill="#f2b25e" cx="32" cy="29" rx="26" ry="10"/><path stroke="#6fa14a" d="m14 29 7 2m8-7 6 5m8 4 5-5"/><path stroke="#ffd790" d="m22 26 3 3m13 5 3-4"/><path stroke="#bd936b" fill="none" d="M26 13q-3-3 1-7m10 7q-3-3 1-7"/>',
 potato:'<path fill="#dcaa59" d="M8 36Q8 22 21 18Q35 4 47 15Q61 23 51 38Q40 55 21 53Q6 53 8 36Z"/><path fill="none" stroke="#b07a45" stroke-width="3" d="M17 34l2 -2m8 12 2 -1m6 -20 2 -2m6 10 2 -2"/>',
 vegPotatoSoup:'<path fill="#638eb6" d="M4 30q3 25 22 26h12q19-1 22-26Z"/><ellipse cx="32" cy="29" rx="28" ry="12" fill="#ce8650"/><path d="m10 30 9-5 8 6-8 6Zm17-10 10-2 6 7-10 6Zm11 12 12-4 4 7-10 4Z" fill="#ffe395"/><path d="M18 22q5-4 9 2-4 5-9-2Zm12 13q6-5 9 1-5 5-9-1Z" fill="#58854c"/><path d="M26 12q-4-3 0-8m12 8q-4-3 0-8" fill="none" stroke="#bd936b"/>',
 grain:'<path fill="#ffedbb" d="M9 41Q4 34 15 25Q29 16 32 22Q36 32 22 42Q13 49 9 41ZM29 43Q24 36 35 29Q49 22 54 28Q57 36 44 43Q32 50 29 43ZM25 21Q21 15 30 10Q41 5 45 11Q46 18 36 23Q27 27 25 21Z"/>',
 soda:'<ellipse cx="32" cy="54" rx="16" ry="5" fill="#6f342f" opacity=".23"/><path d="M39 26l3-18 8-3" fill="none" stroke="#e57365" stroke-width="4"/><path d="M13 22h37l-6 30q-11 7-24 0Z" fill="#d83b40"/><path d="M19 41q10 5 25-7l-1 5q-12 12-23 7Z" fill="#fff0df" stroke="none"/><ellipse cx="31.5" cy="22" rx="18.5" ry="5" fill="#fff3df"/><ellipse cx="31.5" cy="22" rx="13" ry="2.5" fill="#8b4737" stroke="none"/><path d="m23 21 4-2m9 3 4-2" stroke="#ffdbad" stroke-width="1.8" fill="none"/>',
 rice:'<ellipse cx="32" cy="43" rx="28" ry="13" fill="#c4d6c9"/><ellipse cx="32" cy="40" rx="27" ry="11" fill="#fff6d9"/><path fill="#edb961" d="M11 38Q13 28 21 26Q22 17 31 19Q40 16 43 24Q53 25 54 38Q40 48 11 38Z"/><g stroke="none"><path fill="#588950" d="m23 28 7 -2 2 4 -6 2Zm12 8 5 -4 3 3 -5 4Z"/><path fill="#d56b3d" d="m17 32 5 -2 3 4 -5 2Zm19 -9 5 2 -1 3 -5 -1Z"/></g>',
 burger:'<path fill="#e6a765" d="M7 39h50q0 14 -13 14H21Q7 52 7 39Z"/><path fill="#82483b" d="M7 35q4 -7 13 -5h25q14 -1 13 8q-1 7 -13 6H18q-13 0 -11 -9Z"/><path fill="#efbb45" d="M10 29h44L42 40l-7 -6 -14 4Z"/><path fill="#76a75b" d="M5 29q3 -7 12 -7h32q8 0 10 8l-8 4 -9 -4 -9 4 -12 -4 -9 3Z"/><path fill="#e4a45b" d="M6 25Q11 7 31 7q22 0 27 18q-25 9 -52 0Z"/><path d="m19 18 4 -2m7 -3 3 1m8 2 4 2" stroke="#fff2cc" stroke-width="3"/>',
 pizza:'<path fill="#ebb266" d="m8 15 49 3 -32 37Z"/><path fill="#f9cd68" d="m12 19 41 2 -27 29Z"/><path fill="#d89449" d="M7 13q22 -6 50 2l-2 7q-25 -7 -45 -2Z"/><g fill="#cb5846"><circle cx="24" cy="27" r="4"/><circle cx="38" cy="27" r="4"/><circle cx="27" cy="39" r="3"/></g>',
 fries:'<g fill="#f2be53"><path d="m13 38 -5 -24 7 -2 7 25Zm8 -2 -2 -30 7 -1 3 30Zm9 -1 2 -26 7 1 -1 26Zm10 0 8 -24 7 3 -8 25Z"/></g><path fill="#d86043" d="m8 29 12 2q9 12 23 1l12 -2 -6 24q-14 8 -33 0Z"/><path fill="#ffe2a1" d="m27 41 9 -1 1 7 -9 1Z"/>'
};
function wokIllustration(kind){
 const tints={veg:'#67a84f',meat:'#ad5845',potato:'#f8d27a'};
 const points=[[19,32],[30,25],[42,30],[24,39],[35,35],[46,39]];
 const recipe=dishes[kind]?.ingredients;
 if(!recipe)return '';
 return points.map(([x,y],i)=>'<rect x="'+x+'" y="'+y+'" width="'+(recipe[i%recipe.length]==='potato'?9:7)+'" height="5" rx="1.5" fill="'+tints[recipe[i%recipe.length]]+'" stroke-width="1.1" transform="rotate('+((i%3-1)*18)+' '+x+' '+y+')"/>').join('');
}
export const artIcon=kind=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#664637" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">'+(illustration[kind]||(kind==='wokFries'?illustration.fries:'')||(dishes[kind]?.station==='rice'?illustration.rice+wokIllustration(kind):'')||'')+'</g></svg>';
export function orderParts(dish,foodOnly=false){const d=dishes[dish];return [...(usesCookedRice(dish)?['grain']:[]),...(d.ingredients??[d.ingredient]),...(!foodOnly?['soda']:[])];}
export function customerMenu(s){
 const enabled=available(s),day=s.day??1,basics=['vegStir','steak','fries'];
 const tier=s.serviceSplit?(day===1?basics:day===2?[...basics,'beefVegStir','vegSoup','rice']:enabled):enabled;
 const allowed=id=>s.rushMenu?(!usesCookedRice(id)||['beefCurryRice','riceMix'].includes(id)):!s.orderFoodOnly||dishes[id].station!=='rice'||!!dishes[id].style;
 const menu=(s.mixedOrders?enabled:tier).filter(id=>enabled.includes(id)&&allowed(id));
 return menu.length?menu:s.orderFoodOnly?enabled.filter(allowed):['rice'];
}
const waves=[
 {name:'Warm-up',start:1,solo:[64,53,62],duo:[46,36,42],orders:[['vegStir'],['beefVegStir'],['steak']]},
 {name:'Lunch Crowd',start:4,solo:[45,49,37,49],duo:[29,32,24,35],orders:[['vegPotatoSoup',1],['beefCurryRice'],['beefPotatoStir',1],['beefVegStir'],['riceMix']]},
 {name:'Rush Hour',start:9,solo:[32,40,26,52],duo:[19,28,16,35],orders:[['beefPotatoStir',1],['beefCurryRice'],['beefVegStir'],['riceMix',1],['vegPotatoSoup'],['beefCurryRice',1],['fries'],['beefVegStir',1],['riceMix'],['vegPotatoSoup',1]]}
];
const rushPhase=n=>n>=9?2:n>=4?1:0;
export const rushName=n=>waves[rushPhase(n)].name;
export function rushOrder(n){
 const wave=waves[rushPhase(n)], [dish,drink]=wave.orders[(n-wave.start)%wave.orders.length];
 return {dish,drink:drink?'soda':null};
}
export function rushSpawnTicks(s){
 const wave=waves[rushPhase((s.foodOrderCount||0)+1)];
 const cadence=s.mode==='solo'?wave.solo:wave.duo;
 return cadence[(s.party||0)%cadence.length];
}
export function orderTime(s,dish,orderNo=1,wantsDrink=false){
 const extra=Math.max(0,(dishes[dish].ingredients?.length??1)-1);
 if(!s.rushMenu)return (s.mode==='solo'?75:36)+extra*20;
 const count=extra+(usesCookedRice(dish)?1:0);
 return (s.mode==='solo'?[85,80,72]:[64,61,54])[rushPhase(orderNo)]+count*20+(wantsDrink?11:0);
}
const dishCadence=[1,1,2,1,2,1,2,3];
export function selectCustomerDish(s,orderNo){
 const menu=customerMenu(s),index=Math.max(0,orderNo-1);
 if(!s.mixedOrders||!menu.length)return menu[index%menu.length]??null;
 if(s.rushMenu&&menu.includes(rushOrder(index+1).dish))return rushOrder(index+1).dish;
 const pos=index%dishCadence.length,count=dishCadence[pos];
 const options=menu.filter(id=>(dishes[id].ingredients?.length??1)===count);
 if(!options.length)return menu[index%menu.length];
 const prior=Math.floor(index/dishCadence.length)*dishCadence.filter(n=>n===count).length+
  dishCadence.slice(0,pos).filter(n=>n===count).length;
 const preferred=count===1?['vegStir','steak','fries']:count===2?['beefVegStir','vegPotatoSoup','beefPotatoStir']:['beefStew'];
 const cycle=[...preferred.filter(id=>options.includes(id)),...options.filter(id=>!preferred.includes(id))];
 return cycle[prior%cycle.length];
}


// The instruction on the floor explains the next usable recipe without changing the kitchen rules.
export function cookingGuide(s,i){
 const hand=s.hands[i];
 if(s.phase!=='open')return null;
 if(s.riceWorkflow){
  if(hand==='raw-grain')return s.jobs?.scoop?{label:'หม้อกำลังหุงข้าว'}:s.portions>0?{label:'หม้อมีข้าวสุกแล้ว วางข้าวสารไว้ก่อน'}:{station:'scoop',label:'ข้าวสาร → ไปหม้อหุงข้าว'};
  if(hand==='cooked-rice')return s.jobs?.rice||s.wok?.ready?{label:'กระทะยังไม่ว่าง'}:s.wok?.rice?{label:'มีข้าวในกระทะแล้ว'}:{station:'rice',label:'ใส่ข้าวสุกลงกระทะ ›'};
 }
 if(s.wok){
  if(!hand&&s.wok.parts.length&&!s.jobs?.rice&&!s.wok.ready){
   if(s.riceWorkflow&&usesCookedRice(wokDish(s.wok.parts,s.wok.mode))&&!s.wok.rice){
    if(s.jobs?.scoop)return {label:'กำลังหุงข้าว · รอข้าวสุก'};
    return s.portions>0?{station:'scoop',label:'ข้าวสุกพร้อมแล้ว → ไปหยิบข้าว'}:{station:'riceSupply',label:'เมนูนี้ต้องมีข้าวสุก → ไปหยิบข้าวสาร'};
   }
   const preview=wokDish(s.wok.parts,s.wok.mode)||wokDish(s.wok.parts);
   return {station:'rice',label:'เริ่มทำ '+dishes[preview].label+' ('+(s.wok.parts.length+(s.rushMenu&&s.wok.rice?1:0))+'/'+(s.rushMenu&&s.wok.rice?4:3)+')'};
  }
  if(hand?.startsWith('prep-')){
   const kind=hand.slice(5);
   const appliance=s.guests?.find(g=>g.phase==='ordered'&&dishes[g.dish]?.tool&&dishes[g.dish].ingredient===kind&&s.machines.includes(g.dish));
   if(appliance&&s.chef===i&&!s.wok.parts.length&&!s.stock?.[appliance.dish]&&!s.jobs?.[appliance.dish])return {station:appliance.dish,label:ingredients[kind].name+'ซอย → '+dishes[appliance.dish].tool+' ›'};
   if(s.wok.ready)return {label:dishes[s.wok.ready].label+'สุกแล้ว → ใช้จานตักออกก่อน'};
   if(s.jobs?.rice)return {label:'กระทะกำลังผัด'};
   if(s.wok.parts.includes(kind))return {label:ingredients[kind].name+'อยู่ในกระทะแล้ว → ลองใส่อย่างอื่น'};
   return {station:'rice',label:'ใส่'+ingredients[kind].name+'ลงกระทะ ›'};
  }
 }
 if(!hand)return null;
 if(hand.startsWith('raw-'))return {station:'board',label:heldLabel(hand)+' → ไปเขียง'};
 if(!hand.startsWith('prep-'))return null;
 const kind=hand.slice(5);
 const matching=s.guests?.find(g=>g.phase==='ordered'&&dishes[g.dish]?.ingredient===kind&&available(s).includes(g.dish));
 const dish=matching?.dish??({veg:'rice',meat:'burger',potato:'fries'})[kind];
 if(!dish)return null;
 const {name}=ingredients[kind],tool=dishes[dish].tool||'กระทะข้าวผัด';
 if(dishes[dish].tool&&!s.machines.includes(dish))return {label:name+'ซอย → ซื้อ'+tool+'ตอนปิดร้านก่อน'};
 if(s.chef!==i)return {label:name+'ซอย → ส่งให้คนทำครัวหรือสลับหน้าที่'};
 if(dish==='rice'&&!s.portions&&!s.rice)return {station:'scoop',label:'ผักซอย → แตะเพื่อตักข้าวก่อน'};
 if((dish==='rice'?s.rice:s.stock?.[dish])>0)return {label:tool+'มีอาหารแล้ว → เอาจานไปตักออกก่อน'};
 if(s.jobs?.[dish])return {label:tool+'ยังไม่ว่าง'};
 return {station:dish,label:name+'ซอย → '+tool+' ›'};
}
