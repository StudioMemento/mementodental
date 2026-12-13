import {axialRoll} from './motion.js';

// No secondary context in the WebGL path. When only Canvas 2D is available
// we can still turn the sampled 3D surfaces on a worker, without fetching a
// second model bundle. Unsupported or reduced-motion clients keep the photo.
export function inspection(root,clear,soft,reduced,compact){
  const source=root.dataset.relief;
  let disabled=reduced||!source||!window.Worker||!window.OffscreenCanvas||!!navigator.connection?.saveData;
  let worker=null,request=0,prepared=false,busy=false,pair=null,latest=0,clock=0,active=false;
  function reset(){
    worker?.terminate();worker=null;prepared=busy=active=false;pair=null;request++;
  }
  function stop(){
    if(active)reset();
  }
  function load(item,k,art){
    if(disabled)return;
    const id=++request;
    prepared=busy=false;active=true;pair=null;clock=latest=0;
    try{
      if(!worker){
        worker=new Worker(source,{type:'module'});
        worker.onerror=()=>{disabled=true;reset();};
        worker.onmessage=({data})=>{
          if(request!==data.id||!active){data.bitmap?.close();return;}
          if(data.failed){reset();return;}
          if(data.ready){prepared=true;return;}
          busy=false;
          const bitmap=data.bitmap;
          if(!pair){
            pair=[clear,soft].map(node=>{
              const layer=document.createElement('canvas');
              layer.width=bitmap.width;layer.height=bitmap.height;
              layer.className='fb-picture';node.replaceChildren(layer);
              return layer.getContext('2d');
            });
          }
          for(const ctx of pair){
            ctx.globalCompositeOperation='copy';ctx.drawImage(bitmap,0,0);
          }
          bitmap.close();
        };
      }
      const width=compact?768:1152;
      const depth='assets/relief/'+item.id+'-'+k+'.bin';
      const absolute=url=>new URL(url,document.baseURI).href;
      worker.postMessage({id,art:absolute(art),depth:absolute(depth),width});
    }catch{disabled=true;reset();}
  }
  function rotate(item,k,elapsed){
    if(!prepared||busy||document.hidden||elapsed<=0)return;
    if(!clock)clock=elapsed;
    if(elapsed-latest<.027&&latest>0)return;
    latest=elapsed;
    const limit=item.id==='mouth-mirror'||item.id==='metz-scissors'?.27:.36;
    const roll=limit*axialRoll(item.id,k,elapsed-clock);
    busy=true;worker.postMessage({id:request,roll});
  }
  return {rotate,load,stop};
}
