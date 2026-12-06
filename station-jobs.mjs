import {dishes,ingredients,wokDish,usesCookedRice} from './public/menu.js';
import {objects} from './public/map.js';

const duration={rice:1150,burger:1250,pizza:1400,fries:1100,sink:1080,soda:950};
const otherJob=(s,seat)=>Object.values(s.jobs).some(job=>job.actor===seat&&!job.unattended);
export function startRiceCooker(s,seat){
 if(!s.riceWorkflow||s.phase!=='open'||s.hands[seat]!=='raw-grain'||s.jobs.scoop||s.portions>0)return 'ต้องใช้ข้าวสารและหม้อหุงข้าวว่าง';
 if(otherJob(s,seat))return 'ทำงานที่สถานีเดิมให้เสร็จก่อน';
 const starts=Date.now()+180;
 s.hands[seat]=null;s.jobs.scoop={actor:seat,stage:'loaded',unattended:true,starts,ends:starts+1250};
 return '';
}
export function startWok(s,seat){
 if(!s.wok||s.hands[seat]||s.jobs.rice||s.wok.ready||otherJob(s,seat))return 'กระทะไม่พร้อมผัด';
 const dish=wokDish(s.wok.parts,s.wok.mode);if(!dish)return 'เอาวัตถุดิบที่ซอยแล้วมาใส่ก่อน';
 if(s.riceWorkflow){
  if(usesCookedRice(dish)&&!s.wok.rice)return 'เอาข้าวสุกมาใส่กระทะก่อน';
  if(!usesCookedRice(dish)&&s.wok.rice)return 'มีข้าวแล้ว เลือกเมนูที่ใช้ข้าวสุก';
  if(dish==='beefCurryRice'&&!s.rushMenu)return 'สูตรนี้ยังไม่เปิด';
 }else if(usesCookedRice(dish)&&s.portions>0)s.portions--;
 const {cost,power}=dishes[dish],starts=Date.now()+210;
 s.cash-=cost;s.cost+=cost;s.power+=Math.max(0,power-s.slots.filter(v=>v==='gear').length);
 s.jobs.rice={stage:'loaded',actor:seat,starts,ends:starts+duration.rice+(s.wok.parts.length-1)*320,dish};
 return '';
}
const isWashable=(s,seat,held)=>held==='dirty'||/^(meal|plated)-/.test(held)&&!s.guests.some(g=>g.id===s.tickets[seat]&&g.phase==='ordered');
export function loadSink(s,seat){
 if(!s.batchSink||!isWashable(s,seat,s.hands[seat]))return 'นำจานใช้แล้วมาใส่เครื่องล้าง';
 if(s.jobs.sink)return 'เครื่องกำลังล้าง';
 if(s.sinkLoad>=3)return 'เครื่องเต็ม ล้างจานก่อน';
 s.sinkLoad=(s.sinkLoad||0)+1;s.hands[seat]=s.tickets[seat]=null;return '';
}
export function startStation(s,seat,key){
 const held=s.hands[seat],existing=s.jobs[key],now=Date.now();
 if(key==='rice'&&s.wok&&!existing)return startWok(s,seat);
 if(existing?.actor!=null)return 'สถานีกำลังทำงาน';
 if(otherJob(s,seat))return 'ทำงานที่สถานีเดิมให้เสร็จก่อน';
 let batchCount=existing?.count;
 if(!existing){
  if(key==='sink'){
   if(s.batchSink){
    if(held)return 'วางของก่อนเริ่มล้างจาน';
    if(s.cleanSink>0)return 'หยิบจานล้างแล้วออกก่อน';
    const staged=s.sinkLoad||0;
    const fromBacklog=Math.min(s.dirtySink||0,3-staged);
    batchCount=staged+fromBacklog;
    if(!batchCount)return 'ใส่จานใช้แล้วก่อนเริ่มล้าง';
    s.sinkLoad=0;s.dirtySink-=fromBacklog;
   }else if(isWashable(s,seat,held)){s.hands[seat]=null;s.tickets[seat]=null;}
   else if(s.dirtySink&&!held)s.dirtySink--;
   else return 'นำจานใช้แล้วมาล้าง';
  }else{
   if(seat!==s.chef)return 'ให้คนทำครัวเริ่มงาน';
   if(key==='soda'){
    if(s.serviceSplit&&(held||s.soda))return 'ต้องมือว่างและที่วางเครื่องดื่มไม่เต็ม';
    if((held&&!held.startsWith('plated-'))||s.soda)return 'ใช้มือว่างหรือถือจานอาหารมารินโซดา';
   }else{
    const dish=dishes[key];
    if(!dish||(dish.tool&&!s.machines.includes(key)))return 'ต้องซื้อเครื่องก่อน';
    if(key==='rice'&&!s.portions)return 'ตักข้าวก่อนผัด';
    if(held!=='prep-'+dish.ingredient)return 'ต้องเตรียม'+ingredients[dish.ingredient].name+'ที่เขียงก่อน';
    if((key==='rice'?s.rice:s.stock[key])>0)return 'ตักอาหารที่สุกแล้วออกก่อน';
    if(key==='rice')s.portions--;
    s.hands[seat]=null;
   }
   const cost=dishes[key]?.cost??3,power=dishes[key]?.power??1;
   s.cash-=cost;s.cost+=cost;s.power+=Math.max(0,power-s.slots.filter(v=>v==='gear').length);
  }
 }
 s.jobs[key]={...existing,...(batchCount?{count:batchCount}:{}),stage:'loaded',actor:seat,starts:now+330,ends:now+330+duration[key]+(existing?.dish?Math.max(0,s.wok.parts.length-1)*320:0)};
 return '';
}
export function pauseStation(s,seat){
 for(const [key,job] of Object.entries(s.jobs))if(job.actor===seat&&!job.unattended)s.jobs[key]={...job,stage:'loaded',actor:null,starts:0,ends:0};
}
export function advanceStations(s,now){
 let changed=false;
 for(const [key,job] of Object.entries(s.jobs)){
  if(job.actor===null)continue;
  if(!job.unattended){
   const p=s.positions[job.actor],t=objects(s)[key],dx=t.x-p.x,dy=t.y-p.y;
   if(Math.abs(dx)+Math.abs(dy)!==1||p.dir!==(dx===1?'right':dx===-1?'left':dy===1?'down':'up')){
    pauseStation(s,job.actor);changed=true;continue;
   }
  }
  if(now>=job.ends){
   if(key==='sink'){
    if(s.manualPlateReturn){
     const ready=(s.cleanSink||0)+(job.count||1);
     s.cleanSink=s.batchSink?Math.min(3,ready):ready;
     if(s.batchSink&&ready>3)s.dirtySink+=ready-3;
    }else s.plates++;
   }
   else if(key==='scoop'&&job.unattended)s.portions=1;
   else if(key==='soda'&&!s.serviceSplit&&s.hands[job.actor]?.startsWith('plated-'))s.hands[job.actor]=s.hands[job.actor].replace('plated-','meal-');
   else if(key==='rice'&&s.wok&&job.dish){s.wok.ready=job.dish;s.rice=1;}
   else if(key==='soda'||key==='rice')s[key]++;else s.stock[key]++;
   delete s.jobs[key];changed=true;
  }else if(job.stage==='loaded'&&now>=job.starts){job.stage='working';changed=true;}
 }
 return changed;
}
