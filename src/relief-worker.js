import {makeRelief} from './relief.js';
import {expand} from './pack.js';

// No animation queue. One outstanding frame at a time, and only while a
// software-rendered close-up is visible. Texture and grid are page-local.
let token=0,paint,image,canvas,ctx;
self.onmessage=async({data})=>{
  const {id,art,depth,width,roll}=data;
  try{
    if(art){
      token=id;
      const [grid,picture]=await Promise.all([
        fetch(depth,{priority:'low'}).then(expand),
        fetch(art).then(r=>r.blob()).then(blob=>createImageBitmap(blob))
      ]);
      if(token!==id){picture.close();return;}
      const height=width*5/8;
      canvas=new OffscreenCanvas(width,height);
      ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(picture,0,0,width,height);picture.close();
      const photo=ctx.getImageData(0,0,width,height);
      paint=makeRelief(grid,photo);
      image=new ImageData(paint(0),width,height);
      self.postMessage({id,ready:true});return;
    }
    if(id!==token||!paint)return;
    paint(roll);ctx.putImageData(image,0,0);
    const bitmap=canvas.transferToImageBitmap();
    self.postMessage({id,bitmap},[bitmap]);
  }catch{self.postMessage({id,failed:true});}
};
