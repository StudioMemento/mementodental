import {heroFrame, smoothstep} from './layout.js';

// Accumulate the light field in float precision. Overlapping 8-bit Canvas
// gradients had already quantised to concentric rings before the last pass.
// The soft light and shadow are evaluated only on resize. A fine display
// grid gets one interpolation and one dithered conversion, including black.
function smoothPeak(r2){
  if(r2>=1)return 0;
  const z=1-r2;
  return z*z*z*z;
}
export function paintStudio(canvas,w,h){
  const scene=canvas.parentElement;
  const f=heroFrame(w,h),cx=f.ax,cy=f.ay,sx=f.width,sy=f.height;
  const prop=(node,name,value)=>node.style.setProperty('--'+name,value.toFixed(2)+'px');
  prop(scene.parentElement,'light-x',cx-.416*sx);
  prop(scene.parentElement,'light-y',cy-.349*sy);
  prop(scene.parentElement,'light-w',sx*.194);
  const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(2950000/(w*h)));
  const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
  const key=width+'x'+height+'@'+w+'x'+h;
  if(canvas.dataset.painted===key)return;
  canvas.dataset.painted=key;
  const args={w,h,width,height,cx,cy,sx,sy};
  const paint=pixels=>{
    if(canvas.dataset.painted!==key)return;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)return;
    canvas.width=width;canvas.height=height;
    if(typeof ImageData==='function')ctx.putImageData(new ImageData(pixels,width,height),0,0);
    else{
      const data=ctx.createImageData(width,height);
      data.data.set(pixels);ctx.putImageData(data,0,0);
    }
  };
  // Allow the lettering and main interaction loop to continue while the
  // room lighting is calculated. Discard outdated sizes during a rotation.
  if(canvas.dataset.worker&&typeof Worker!=='undefined'){
    const queued=pending.get(canvas);
    if(queued){queued.next={args,paint};return;}
    let worker;
    try{
      worker=new Worker(canvas.dataset.worker,{type:'module'});
      const job={paint,args,next:null};
      pending.set(canvas,job);
      const close=()=>{pending.delete(canvas);worker.terminate();};
      const fail=()=>{
        close();
        const latest=job.next||job;
        latest.paint(studioPixels(latest.args));
      };
      worker.onerror=event=>{event.preventDefault();fail();};
      worker.onmessageerror=fail;
      worker.onmessage=({data})=>{
        if(job.next){
          job.args=job.next.args;job.paint=job.next.paint;job.next=null;
          worker.postMessage(job.args);
        }else{close();job.paint(data);}
      };
      worker.postMessage(args);return;
    }catch{
      pending.delete(canvas);worker?.terminate();
    }
  }
  paint(studioPixels(args));
}
const pending=new WeakMap();
export function studioPixels({w,h,width,height,cx,cy,sx,sy}){
  const sw=Math.min(width,Math.ceil(312*w/h),640),sh=Math.min(height,Math.max(218,Math.round(sw*h/w)),442);
  const nx=sw+1;
  const field=new Float32Array(nx*(sh+1)*3);
  for(let i=0;i<field.length;i+=3){field[i]=8;field[i+1]=11;field[i+2]=15;}
  function light(x,y,a,b,angle,tone,strength,over=false){
    const c=Math.cos(angle),s=Math.sin(angle);
    const rgb=Number.parseInt(tone.slice(1),16),red=rgb>>16,green=(rgb>>8)&255,blue=rgb&255;
    const dx=Math.abs(a*c)+Math.abs(b*s),dy=Math.abs(a*s)+Math.abs(b*c);
    const left=Math.max(0,Math.floor((x-dx)*sw/w)),right=Math.min(sw,Math.ceil((x+dx)*sw/w));
    const top=Math.max(0,Math.floor((y-dy)*sh/h)),bottom=Math.min(sh,Math.ceil((y+dy)*sh/h));
    for(let j=top;j<=bottom;j++){
      const v=j*h/sh-y;
      for(let i=left;i<=right;i++){
        const u=i*w/sw-x;
        const radius=((u*c+v*s)/a)**2+((v*c-u*s)/b)**2;
        const value=smoothPeak(radius)*strength;
        if(!value)continue;
        const p=3*(j*nx+i);
        const r=field[p],g=field[p+1],b0=field[p+2];
        field[p]+=value*(over?red-r:red*(1-r/255));
        field[p+1]+=value*(over?green-g:green*(1-g/255));
        field[p+2]+=value*(over?blue-b0:blue*(1-b0/255));
      }
    }
  }
  // Large diffused overhead source, dark flag on the right, curved
  // cyclorama and a strip of light grazed across the stage at floor height.
  const length=Math.hypot(w*.61,cy*.91),incline=Math.atan2(cy*.79,w*.52);
  const area=Math.max(sx,w*.65);
  light(.35*w,.43*h,.79*w,.86*h,-.16,'#222931',.68);
  light(cx-.16*sx,cy-.025*sy,area*1.18,sy*.88,.04,'#465668',.54);
  light(cx+.28*sx,cy-.16*sy,area*.62,sy*.69,.09,'#162a35',.46);
  light(.122*w,cy*.52,length,Math.max(sy*.39,h*.22),incline,'#5d6772',.41);
  light(-.021*w,.016*h,length*1.09,sy*.421,incline,'#a9b5c3',.48);
  light(.044*w,.042*h,length*.81,sy*.173,incline,'#e1e4e6',.215);
  light(cx-.34*sx,cy-.245*sy,.35*sx,.3*sy,.46,'#555962',.21);
  light(cx+.435*sx,cy+.064*sy,.41*sx,.69*sy,.22,'#06101b',.5,true);
  const floor=cy+.366*sy;
  light(cx-.11*sx,floor-.067*sy,area*1.29,sy*.51,.014,'#343c48',.52);
  light(cx-.28*sx,floor,sx*1.16,sy*.271,.048,'#606975',.54);
  light(cx-.34*sx,floor-.01*sy,sx*.88,sy*.229,.035,'#888c95',.528);
  light(cx+.24*sx,floor+.068*sy,sx*.84,sy*.135,.074,'#748594',.49);
  light(cx-.241*sx,floor+.031*sy,sx*.233,sy*.075,.09,'#f3f4f4',.39);
  light(cx-.14*sx,floor+.051*sy,sx*.372,sy*.072,.09,'#b1b5b6',.39);
  light(cx-.29*sx,floor+.076*sy,sx*.14,sy*.125,.265,'#788690',.24);
  light(cx+.245*sx,floor+.138*sy,sx*.25,sy*.099,.102,'#061019',.42,true);
  const lengthShadow=Math.min(w-cx+sx*.21,1.43*sx);
  for(let i=Math.floor(sw*.5);i<=sw;i++){
    const dx=i*w/sw-cx,t=dx/lengthShadow;
    const opacity=(1-.95*smoothstep(.32,1,t))*smoothstep(0,.1,t);
    const spread=.008+.021*t;
    for(let j=Math.max(0,Math.floor(sh*(floor-.2*sy)/h));j<=sh;j++){
      const v=(j*h/sh-floor-.106*dx)/sy;
      const base=1-smoothstep(.052-spread,.052+spread,Math.abs(v-.025));
      const arm=1-smoothstep(.011-spread,.011+spread,Math.abs(v+.062));
      const darkness=opacity*(.94*base+.68*arm*(1-base)),p=3*(j*nx+i);
      field[p]+=darkness*(3-field[p]);
      field[p+1]+=darkness*(5-field[p+1]);
      field[p+2]+=darkness*(8-field[p+2]);
    }
  }
  light(cx-.002*sx,floor+.054*sy,.445*sx,.03*sy,.14,'#030508',.86,true);
  const pixels=new Uint8ClampedArray(width*height*4);
  const row=new Float32Array(nx*3);
  // Fixed, zero-mean triangular dither, one neutral sample per output pixel.
  let seed=127331;
  for(let y=0,d=0;y<height;y++){
    const fy=y*sh/height,j=Math.floor(fy),dy=fy-j;
    for(let p=0,k=j*row.length;p<row.length;p++,k++)
      row[p]=field[k]+dy*(field[k+row.length]-field[k]);
    const distance=(y*h/height-floor)/sy;
    const matte=smoothstep(-.17,.03,distance)*(1.-smoothstep(.05,.32,distance));
    const amount=.0107+matte*.0084;
    for(let x=0;x<width;x++,d+=4){
      const fx=x*sw/width,i=Math.floor(fx),dx=fx-i,o=i*3;
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      const grain=(((seed>>>24)+((seed>>>8)&255))-255)*amount;
      pixels[d]=row[o]+(row[o+3]-row[o])*dx+grain;
      pixels[d+1]=row[o+1]+(row[o+4]-row[o+1])*dx+grain;
      pixels[d+2]=row[o+2]+(row[o+5]-row[o+2])*dx+grain;
      pixels[d+3]=255;
    }
  }
  return pixels;
}
