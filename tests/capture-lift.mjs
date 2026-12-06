import {writeFile} from 'node:fs/promises';

export async function captureFilm(page){
 const cdp=await page.context().newCDPSession(page),frames=[];
 cdp.on('Page.screencastFrame',frame=>{
  void cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});
  const time=Math.round(frame.metadata.timestamp*1000);
  if(!frames.length||time-frames.at(-1).time>=48)frames.push({time,data:frame.data});
 });
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:89,everyNthFrame:1});
 return async()=>{
  await cdp.send('Page.stopScreencast');await cdp.detach();
  const tab=await page.context().browser().newPage();
  try{
   const encoded=await tab.evaluate(async frames=>{
    const images=await Promise.all(frames.map(async f=>{const i=new Image();i.src='data:image/jpeg;base64,'+f.data;await i.decode();return i;}));
    const c=document.createElement('canvas');document.body.append(c);c.width=images[0].width;c.height=images[0].height;
    const ctx=c.getContext('2d'),stream=c.captureStream(24),type=['video/mp4;codecs=avc1.42001E','video/mp4','video/webm;codecs=vp9'].find(t=>MediaRecorder.isTypeSupported(t));
    const rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:2600000}),chunks=[];
    const finished=new Promise(resolve=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=resolve;});
    ctx.drawImage(images[0],0,0);rec.start();const start=performance.now(),t0=frames[0].time;
    for(let n=0;n<images.length;n++){
     const remaining=frames[n].time-t0-(performance.now()-start);
     if(remaining>0)await new Promise(r=>setTimeout(r,remaining));
     ctx.drawImage(images[n],0,0);
    }
    await new Promise(r=>setTimeout(r,150));rec.stop();await finished;stream.getTracks().forEach(t=>t.stop());
    const blob=new Blob(chunks,{type}),url=URL.createObjectURL(blob);
    const v=document.createElement('video');v.muted=true;v.src=url;
    await new Promise((r,j)=>{v.onloadeddata=r;v.onerror=()=>j(Error('video decode'));});
    const data=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);});
    return {data,type,frames:frames.length,width:v.videoWidth,height:v.videoHeight,seconds:(frames.at(-1).time-t0)/1000};
   },frames);
   const {data,...meta}=encoded;
   const filename='test-output/Little-Kitchen-chop-to-table.'+(meta.type.includes('mp4')?'mp4':'webm');
   await writeFile(filename,Buffer.from(data,'base64'));console.log('Decoded gameplay film',filename,meta);
  }finally{await tab.close();}
 };
}

