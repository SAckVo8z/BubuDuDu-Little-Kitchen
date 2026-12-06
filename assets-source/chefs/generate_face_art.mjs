// Pull only eyes, cheek color and mouth ink from the exact illustrations the lobby uses.
import {chromium} from 'playwright-core';
import {writeFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
try{
 const page=await browser.newPage();
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:8813/');
 const inks=await page.evaluate(async()=>{
  const patches={
   bubu:{url:'/cutin/bubu-wok-art.jpeg',features:[
    ['ink',250,325,39,43,-.258,-.063,.086,.093],['ink',397,328,45,44,.068,-.070,.091,.094],
    ['mouth',316,344,49,65,-.097,-.124,.110,.142],
    ['cheek',195,353,60,81,-.315,-.144,.122,.164],['cheek',432,362,93,85,.203,-.167,.187,.180]]},
   dudu:{url:'/cutin/dudu-wok-sheet.png?v=poses',features:[
    ['ink',445,222,35,36,-.254,-.038,.103,.109],['ink',545,229,35,36,.064,-.053,.108,.108],
    ['mouth',488,239,48,51,-.101,-.104,.147,.156],
    ['cheek',402,244,52,61,-.319,-.127,.139,.171],['cheek',565,252,66,66,.196,-.157,.205,.192]]}
  };
  const output={};
  for(const [who,{url,features}] of Object.entries(patches)){
   const source=new Image();source.src=url;await source.decode();
   const out=document.createElement('canvas');out.width=768;out.height=400;
   const dst=out.getContext('2d');const [minX,maxX,minZ,maxZ]=[-.441,.36,-.29,.09];
   for(const [kind,sx,sy,w,h,x,z,tw,th] of features){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    const ctx=c.getContext('2d');ctx.drawImage(source,sx,sy,w,h,0,0,w,h);
    const id=ctx.getImageData(0,0,w,h),data=id.data;
    const clamp=n=>Math.max(0,Math.min(1,n));
    for(let k=0;k<data.length;k+=4){
     const [r,g,b]=data.subarray(k,k+3);
     const ink=clamp((155-r)/52),pink=clamp((r-g-78)/27)*clamp((r-157)/34);
     const cheek=who==='bubu'?clamp((r-g-15)/18)*clamp((r-180)/40):clamp((r-226)/22)*clamp((g-152)/25);
     const row=Math.floor(k/4/w),col=(k/4)%w;
     const edge=clamp(Math.min(row,col,h-1-row,w-1-col)/2);
     const round=kind==='cheek'?clamp((1-Math.hypot((col-w*.5)/(w*.50),(row-h*.51)/(h*.51)))*15):1;
     data[k+3]*=edge*round*(kind==='ink'?ink:kind==='mouth'?Math.max(ink,pink):cheek);
    }
    ctx.putImageData(id,0,0);
    const px=(x-tw/2-minX)/(maxX-minX)*out.width,py=(maxZ-z-th/2)/(maxZ-minZ)*out.height;
    dst.drawImage(c,px,py,tw/(maxX-minX)*out.width,th/(maxZ-minZ)*out.height);
   }
   output[who]=out.toDataURL().split(',')[1];
  }
  return output;
 });
 for(const [who,png] of Object.entries(inks))await writeFile(new URL(who+'-menu-ink.png',import.meta.url),Buffer.from(png,'base64'));
}finally{await browser.close();}
