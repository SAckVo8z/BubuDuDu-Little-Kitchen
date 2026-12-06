import {mkdirSync as ensureTestOutput} from 'node:fs';
ensureTestOutput('test-output',{recursive:true});
import assert from 'node:assert/strict';

export async function inspectCarry(page){
 await page.route('**/world3d.js',async route=>{
  const response=await route.fetch(),source=await response.text(),marker='renderer.render(scene,camera);';
  assert(source.includes(marker));
  const review=`
   window.liftAction={
    ladle:actors.some(a=>a.lift?.ladle.visible),chop:knife.visible, board:boardKey, dip:actors.some(a=>a.scooping!=null&&performance.now()-a.scooping<580),
    pour:!!stations3D.get('rice')?.pourBoard?.visible,pan:stations3D.get('rice')?.model.userData.stationPhase,
    meal:[...guests.values()].some(n=>n.meal?.getObjectByName('FoodOnPlate')),eat:[...guests.values()].some(n=>n.meal&&n.rig.rotation.x>.09)
   };
   window.liftViews=actors.map((actor,i)=>{
    const lift=actor.lift;if(!lift)return {};
    const projection=node=>{const box=new T.Box3().setFromObject(node);return {low:box.min.y,high:box.max.y};};
    const obj=lift.socket.children[0],hat=actor.rig.getObjectByName('ToqueCrown'),rect=canvas.getBoundingClientRect();
    const pos=actor.pivot.getWorldPosition(new T.Vector3());pos.y+=1.0;if(obj)pos.lerp(lift.socket.getWorldPosition(new T.Vector3()),.52);pos.project(camera);
    let meshes=0,drawn=0,pixelWidth=0;
    if(obj){
     const visible=new Set(renderer.renderLists.get(scene,0).opaque.map(e=>e.object));
     obj.traverse(n=>{if(n.isMesh){meshes++;if(visible.has(n))drawn++;}});
     const bb=new T.Box3().setFromObject(obj),l=bb.min.clone().project(camera),r=bb.max.clone().project(camera);
     pixelWidth=(r.x-l.x)*rect.width/2;
    }
    return {name:actor.character,item:obj?.userData.item??null,authoritative:state.hands[i],count:lift.socket.children.length,
      posed:lift.posing,visible:lift.socket.visible,sleeves:lift.sleeves.visible,meshes,drawn,pixelWidth,job:!!Object.values(state.jobs??{}).find(j=>j.actor===i),
      gap:obj?projection(obj).low-projection(hat).high:null,front:lift.socket.position.z,carryHeight:lift.socket.position.y,food:!!obj?.getObjectByName('FoodOnPlate'),glass:!!obj?.getObjectByName('CitrusSoda'),
      x:rect.x+(pos.x+1)*rect.width/2,y:rect.y+(1-pos.y)*rect.height/2,yaw:actor.pivot.rotation.y,walking:actor.queue?.length>0};
   });
   window.liftTravel??={};
   for(const v of window.liftViews)if(v.item&&v.drawn&&v.front>.55&&v.carryHeight<.77&&v.posed){
    const flags=window.liftTravel[v.item]??={};
    flags[v.walking?'walking':'stopped']=true;
   }`;
  await route.fulfill({response,body:source.replace(marker,marker+review)});
 });
}

export async function checkCarry(players,seat,item,tag,capture=false){
 const shots=[];
 for(const {p} of players){
  await p.waitForFunction(([i,key])=>{const a=window.liftViews?.[i];return a&&a.item===key&&a.authoritative===key&&a.count===(key?1:0)&&a.posed===!!key;},[seat,item]);
  if(item?.startsWith('plated-'))await p.waitForFunction(()=>!window.liftAction.dip);
  const snap=await p.evaluate(i=>window.liftViews[i],seat);
  if(item){assert(snap.front>.55&&snap.carryHeight<.77&&snap.gap<-.15,'Incorrect front carry: '+JSON.stringify(snap));assert(snap.sleeves&&snap.meshes>=1);
   if(/^(meal|plated)-/.test(item))assert(snap.food);
   if(item==='soda'||item.startsWith('meal-'))assert(snap.glass);
  }
  if(capture&&p===players[seat].p){
   assert(snap.drawn===snap.meshes,'Model is outside camera');assert(snap.pixelWidth>=17,'Item too small '+snap.pixelWidth);
   const {width,height}=p.viewportSize();
   const clip={x:Math.max(0,Math.min(width-100,Math.round(snap.x)-50)),y:Math.max(0,Math.min(height-96,Math.round(snap.y)-52)),width:100,height:96};
   shots.push(p.screenshot({path:'test-output/lift-'+tag+'-'+snap.name+'-'+(item||'served')+'.png',clip}));
  }
 }
 await Promise.all(shots);
}
