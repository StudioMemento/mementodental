// Wire format: gzip of the original RGBE data, or of a GLB with lossless
// Meshopt buffer views. The .bin suffix keeps transport decoding explicit.
export function modelOrder(count,initial){
  return Array.from({length:count},(_,j)=>
    (initial+(j%2?1:-1)*Math.ceil(j/2)+count)%count);
}
export const variant=(url,compact)=>compact?
  url.replace(/^assets\/(models|light)\/(.+)\.(webp|glb)$/, 'assets/mobile/$1/$2.$3'):url;

export async function expand(response){
  if(!response.ok)throw Error('Asset '+response.status);
  if(response.body&&typeof DecompressionStream==='function'){
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  const {gunzipSync}=await import('three/examples/jsm/libs/fflate.module.js');
  const bytes=gunzipSync(new Uint8Array(await response.arrayBuffer()));
  return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
}
export const studio='assets/env/studio-softbox.rgbe';
export const chair='assets/models/station.glb';

// Start the binary transfers alongside the dynamic graphics bundle. Limit
// traffic so the type, film and display keep priority on slower connections.
export function prepareModels(catalog,compact,initial=0,request=fetch){
  const files=new Map(),controller=new AbortController();
  const items=catalog.instruments;
  const order=modelOrder(items.length,initial);
  const backlog=order.map(i=>items[i].model);
  const width=compact?2:3;
  let active=0,closed=false;
  function pump(){
    while(!closed&&active<width&&backlog.length){
      const path=backlog.shift();
      active++;
      fetchOne(path,'low').then(complete,complete);
    }
  }
  function complete(){active--;pump();}
  function fetchOne(path,priority){
    if(files.has(path))return files.get(path);
    const url=variant(path,compact)+'.bin';
    const data=request(url,{priority,signal:controller.signal}).then(expand);
    data.catch(()=>{});files.set(path,data);
    return data;
  }
  fetchOne(studio,'auto');
  fetchOne(chair,'low');
  pump();
  return {
    order,
    async take(path){
      if(closed)throw Error('Renderer closed');
      // A parser may catch up to the download queue on a fast CPU.
      if(!files.has(path)){
        const index=backlog.indexOf(path);
        if(index!==-1)backlog.splice(index,1);
        fetchOne(path,'low');
      }
      const result=await files.get(path);
      files.delete(path);
      return result;
    },
    cancel(){closed=true;controller.abort();backlog.length=0;files.clear();}
  };
}

// A yield between heavy setup tasks gives the compositor the next frame.
export function nextPaint(){
  if(typeof requestAnimationFrame!=='function'||typeof document==='undefined'||document.hidden)return;
  return new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
}
