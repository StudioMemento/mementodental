import {projectFrame} from './arrival.js';
import {introTiming} from './intro.js';
import {editionFile} from './finishes.js';
import intro from './intro-frames.json';
import { plateFrame,carouselSlot,wrapRel,smoothstep,lerp,hitSlots,orbitFrame } from './layout.js';

// The fallback uses a single row in the coordinate space of the glass, including
// the hand-off at full scale. No static screenshot is swapped into the display.
export function createDOMView({root,catalog,reduced,compact}){
  const N=catalog.instruments.length;
  const wrap=document.createElement('div');
  wrap.className='fb';
  wrap.innerHTML='<div class="fb-hero"><img class="fb-ws" alt="" src="assets/img/workstation.webp"><div class="fb-screen"></div></div><div class="fb-row"><div class="fb-clear"></div><div class="fb-softrow"></div></div><div class="fb-plate"><div class="fb-detail-focus"><div class="fb-window"></div></div><div class="fb-boundary"><div class="fb-window"></div></div></div>';
  root.insertBefore(wrap,root.querySelector('#gl'));
  const [hero,row,plate]=wrap.children;
  const [ws,screen]=hero.children;
  const [clear,soft]=row.children;
  const [detail,boundary]=plate.children,windowEl=detail.firstChild,mist=boundary.firstChild;
  // Only the opening chair motion is pre-rendered. Interactions, screen travel
  // and comparisons respond immediately, even before WebGL is ready.
  const movie=document.createElement('video');
  movie.playsInline=true;movie.muted=true;movie.disablePictureInPicture=true;
  const film=document.createElement('canvas');
  film.className='fb-opening';
  let extractor=null,filmCtx=null,movieOn=false,paused=false,renderedFrame=0,ended=false,failed=false,callback=0;
  // Commit one decoded frame and its matching screen transform to the DOM
  // together. A natively composited video can otherwise advance independently
  // from the overlay on a busy compositor.
  function presentFrame(t){
    if(!filmCtx||!extractor||movie.readyState<2||failed||ended||paused||!movieOn)return;
    const frame=Math.min(intro.frames.length-1,Math.round(t*intro.fps));
    if(frame===renderedFrame&&film.dataset.painted)return;
    // One H.264 frame carries RGB on the left and its silhouette on
    // the right. Decode both on the same tick, only while the arm moves.
    const w=film.width,h=film.height;
    extractor.drawImage(movie,0,0,w*2,h);
    // Read one frame back, and copy just the visible, prematted half.
    const pair=extractor.getImageData(0,0,w*2,h),px=pair.data,offset=w*4-3;
    for(let row=0;row<px.length;row+=w*8){
      for(let p=row+3,end=row+w*4;p<end;p+=4){
        const cover=px[p+offset];
        px[p]=cover<4?0:cover>251?255:cover;
      }
    }
    filmCtx.putImageData(pair,0,0,0,0,w,h);
    film.classList.add('painted');
    film.dataset.painted='1';
    renderedFrame=frame;
    if(clip)projectShot(frame);
  }
  const capture=(_,meta)=>{
    callback=0;
    if(ended||failed||!movieOn||paused)return;
    presentFrame(meta.mediaTime);
    callback=movie.requestVideoFrameCallback(capture);
  };
  let started=false;
  function loadFilm(){
    if(reduced||navigator.connection?.saveData||movie.src||failed)return;
    movieOn=true;
    hero.insertBefore(film,screen);
    movie.addEventListener('error',()=>{failed=true;movieOn=false;});
    movie.addEventListener('ended',()=>{ended=true;renderedFrame=intro.frames.length-1;extractor=null;});
    movie.src=compact?'assets/img/opening-small.mp4?v=13':'assets/img/opening.mp4?v=13';
    movie.defaultPlaybackRate=introTiming.rate;
    movie.preload='auto';
    // Some mobile browsers defer decoding until a user gesture. A loaded
    // poster can be shown if the film alone has not started buffering.
    movie.load();
  }
  if(!location.hash)loadFilm();
  document.addEventListener('visibilitychange',()=>{
    if(!started||failed||!movieOn||paused||ended)return;
    if(document.hidden)movie.pause();
    else movie.play().catch(()=>{if(!paused){failed=true;movieOn=false;}});
  });
  function start(){
    if(started||!movieOn||failed)return;
    film.width=movie.videoWidth/2||(compact?672:960);
    film.height=movie.videoHeight||(compact?504:720);
    movie.playbackRate=introTiming.rate;
    const pair=document.createElement('canvas');
    pair.width=film.width*2;pair.height=film.height;
    extractor=pair.getContext('2d',{willReadFrequently:true});
    filmCtx=film.getContext('2d');
    if(!filmCtx||!extractor){movieOn=false;return;}
    if(!callback&&movie.requestVideoFrameCallback)callback=movie.requestVideoFrameCallback(capture);
    started=true;
    movie.play().catch(()=>{if(!paused){failed=true;movieOn=false;}});
  }
  function rewind(){
    if(!movie.src)loadFilm();
    if(!movie.src||failed)return;
    movieOn=true;
    paused=true;movie.pause();movie.currentTime=0;
    renderedFrame=0;started=paused=ended=false;
    if(callback)movie.cancelVideoFrameCallback?.(callback);
    callback=0;delete film.dataset.painted;film.classList.remove('painted');
    if(filmCtx)filmCtx.clearRect(0,0,intro.w,intro.h);
  }
  function settle(){
    paused=true;movie.pause();movieOn=false;ended=true;
    if(callback)movie.cancelVideoFrameCallback?.(callback);
    callback=0;extractor=null;
  }
  const lamp={x:0,y:0,light:0};

  let clip,placed=-1,projection;
  const items=catalog.instruments.map(ins=>{
    const a=new Image(),b=new Image();
    for(const im of [a,b]){im.alt='';im.className='fb-item';im.src=ins.carouselStill;}
    const ghost=b.cloneNode();
    screen.append(a);clear.append(b);soft.append(ghost);
    return {a,b,ghost,edition:0};
  });
  // One moving reflection, clipped by the actual alpha channel of the
  // selected tool. No unmasked light crosses a label or the background.
  const gleam=document.createElement('div');
  gleam.className='fb-sheen';
  let lit=null;
  function illuminate(container,src,delay){
    if(reduced)return;
    const mask='url("'+src+'")';
    gleam.style.maskImage=mask;gleam.style.webkitMaskImage=mask;
    container.append(gleam);
    if(gleam.animate){
      for(const a of gleam.getAnimations())a.cancel();
      gleam.animate({backgroundPosition:['50% 0%','50% 100%'],opacity:[0,.34,.26,0]},
        {duration:1550,delay,easing:'cubic-bezier(.27,.46,.39,1)'});
    }
  }
  // Atlases can be cached compressed. Keep at most one decoded
  // sheet alive, and draw a frame only after crossing an angular boundary.
  let turn=null;
  function releaseTurn(){
    if(!turn)return;
    turn.img.onload=null;
    turn.canvas.remove();
    turn.pic.hidden=false;
    turn=null;
  }
  function drawTurn(angle){
    if(!turn?.ready)return;
    const {n,x,y}=orbitFrame(angle);
    if(turn.last===n)return;
    turn.last=n;
    const {canvas,ctx,pic,img}=turn;
    if(n===0){canvas.hidden=true;pic.hidden=false;return;}
    ctx.clearRect(0,0,1024,256);
    ctx.drawImage(img,x,y,1024,256,0,0,1024,256);
    if(gleam.parentElement===windowEl)gleam.remove();
    canvas.hidden=false;pic.hidden=true;
  }
  function turnProfile(S,ins,edition){
    if(!turn){
      if(S.tr.t<1||(!S.spinTarget&&navigator.connection?.saveData))return;
      const canvas=document.createElement('canvas'),img=new Image();
      canvas.width=1024;canvas.height=256;canvas.className='fb-picture';canvas.hidden=true;
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      turn={canvas,ctx,img,pic:windowEl.firstChild,last:-1,ready:false};
      windowEl.append(canvas);
      img.onload=()=>{
        if(turn?.img!==img)return;
        turn.ready=true;drawTurn(S.spin);
      };
      img.decoding='async';img.src=editionFile('assets/orbit/'+ins.id+'.webp',edition);
    }
    drawTurn(S.spin);
  }
  // The hero can appear as soon as the poster or motion track is available.
  // Never wait on artwork for hidden slides.
  const ready=ws.decode?.().catch(()=>{})||Promise.resolve();
  let vw,vh,aspect,details,focus='';
  const setRect=(el,x,y,w,h)=>Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  function setSize(w,h){
    vw=w;vh=h;aspect=w/h;
    clip=plateFrame(w,h,intro.w,intro.h);placed=-1;
    for(const node of [ws,film])setRect(node,clip.left,clip.top,clip.width,clip.height);
  }
  function projectShot(index){
    if(placed===index)return projection;
    placed=index;
    projection=projectFrame(clip,intro,index,aspect);
    const {gx,gy,gw,gh,z,matrix}=projection;
    film.style.transform='scale('+z+')';
    screen.style.transformOrigin='0 0';
    setRect(screen,gx,gy,gw,gh);
    screen.style.transform=matrix?'matrix3d('+matrix.join(',')+')':'none';
    screen.style.opacity=String(smoothstep(1.42,2.4,index/intro.fps));
    return projection;
  }
  function placeScreen(){
    if(placed===-2)return projection;
    placed=-2;
    const [x,y,w,h,angle]=intro.rest;
    const gx=clip.left+x*clip.k,gy=clip.top+y*clip.k,gw=w*clip.k,gh=h*clip.k;
    setRect(screen,gx-gw/2,gy-gh/2,gw,gh);
    screen.style.transformOrigin='center';
    screen.style.transform='rotate('+angle+'deg) scale(1.002)';
    screen.style.opacity='1';
    const [lx,ly,light]=intro.lampRest;
    return projection={gx,gy,gw,gh,angle,bulb:[clip.left+lx*clip.k,clip.top+ly*clip.k,light]};
  }
  // Invert the transform already used for the screen, with no layout reads.
  let displayX=0,displayY=0,halfW=0,halfH=0,cos=1,sin=0;
  function overDisplay(x,y){
    const dx=x-displayX,dy=y-displayY;
    return Math.abs(dx*cos+dy*sin)<=halfW&&Math.abs(dy*cos-dx*sin)<=halfH;
  }
  function render(S,dt){
    hero.hidden=S.mode!=='hero';
    if(S.mode!=='carousel')lit=null;
    const p=S.mode==='hero'?S.p:1;
    const present=movieOn&&!failed;
    if(present){
      if(p>.0001&&!paused){movie.pause();paused=true;}
      if(p===0&&paused&&!ended){paused=false;movie.play().catch(()=>{});}
      if(started&&!movie.requestVideoFrameCallback)presentFrame(Math.floor(movie.currentTime*intro.fps)/intro.fps);
    }
    const showFilm=present&&!ended;
    const {gx,gy,gw,gh,angle,bulb}=showFilm?projectShot(renderedFrame):placeScreen();
    film.hidden=!showFilm;ws.hidden=showFilm;
    screen.style.setProperty('--coat',String(1-smoothstep(.22,.86,p)));
    lamp.x=bulb[0];lamp.y=bulb[1];
    lamp.light=bulb[2]*(1-smoothstep(0,.12,p));
    const cover=Math.max(vw/gw,vh/gh)*1.035;
    const e=lerp(p,smoothstep(0,1,p),.32);
    const sc=Math.exp(lerp(0,Math.log(cover),e));
    const q=smoothstep(.05,.81,p);
    const tx=lerp(0,vw/2-gx,q),ty=lerp(0,vh/2-gy,q);
    if(S.mode==='hero'){
      displayX=gx+tx;displayY=gy+ty;halfW=gw*sc/2;halfH=gh*sc/2;
      const theta=angle*(1-q)*Math.PI/180;
      cos=Math.cos(theta);sin=Math.sin(theta);
    }
    hero.style.transform='translate('+tx+'px,'+ty+'px) translate('+gx+'px,'+gy+'px) rotate('+(-angle*q)+'deg) scale('+sc+') translate('+-gx+'px,'+-gy+'px)';
    hero.style.opacity=1-smoothstep(.945,1,p);
    row.style.opacity=smoothstep(.945,1,p)*S.presence;
    if(S.presence>0&&(!showFilm||renderedFrame>=Math.floor(1.40*intro.fps)))for(let i=0;i<N;i++){
      const rel=wrapRel(i-S.row,N),s=carouselSlot(rel,aspect,S.elapsed,reduced?0:1,vh,p,i);
      const h=s.h*vh*1080/990,w=h*560/1080;
      const {a,b,ghost}=items[i];
      const selected=S.finishes?.[i]||0;
      if(items[i].edition!==selected){
        const art=editionFile(catalog.instruments[i].carouselStill,selected);
        a.src=b.src=ghost.src=art;
        items[i].edition=selected;
      }
      const zoom=1/cover,offset=s.x*vh,ex=vw*.5+offset-w*.5,ey=vh*.5-s.y*vh-h*.5;
      const outside=Math.abs(offset)>(p<1?Math.max(vw/2,gw*cover/2):vw/2)+h*.62;
      if(a.hidden!==outside)a.hidden=b.hidden=ghost.hidden=outside;
      if(outside)continue;
      const tilt=' rotateZ('+-s.roll+'rad) rotateY('+-s.yaw+'rad) rotateX('+s.pitch+'rad) rotateZ(12.5deg)';
      if(p<1){
        setRect(a,gw*.5+(offset-w*.5)*zoom,gh*.5+(-s.y*vh-h*.5)*zoom,w*zoom,h*zoom);
        a.style.opacity=1-s.fade*4.68;
        a.style.transform='perspective('+(h*zoom*3.1)+'px)'+tilt;
      }
      if(p>.94){
        setRect(b,ex,ey,w,h);
        setRect(ghost,ex,ey,w,h);
        b.style.opacity=ghost.style.opacity=1-s.fade*4.68;
        b.style.transform=ghost.style.transform='perspective('+(h*3.1)+'px)'+tilt;
        const blur=Math.min(3.2,s.fade*18).toFixed(1)+'px';
        if(items[i].blur!==blur){b.style.setProperty('--soft',blur);items[i].blur=blur;}
      }
      if(!reduced&&S.mode==='carousel'&&Math.abs(rel)<.5){
        if(!S.dragging&&lit!==i){
          lit=i;illuminate(clear,editionFile(catalog.instruments[i].carouselStill,selected),190);
        }
        setRect(gleam,vw*.5+s.x*vh-w*.5,vh*.5-s.y*vh-h*.5,w,h);
        gleam.style.transform=b.style.transform;
      }
    }
    if(S.mode==='product'){
      const ins=catalog.instruments[S.tr.i];
      const edition=S.finishes?.[S.tr.i]||0;
      const key=ins.id+'/'+S.k+'/'+edition;
      if(focus!==key){
        releaseTurn();
        const pic=new Image(); pic.className='fb-picture';pic.alt='';pic.src=editionFile(ins.sections[S.k].still,edition);
        windowEl.replaceChildren(pic);
        boundary.hidden=S.k===2;
        detail.classList.toggle('whole',S.k===2);
        mist.replaceChildren();
        const pictures=[pic];
        if(S.k!==2){const clone=pic.cloneNode();mist.append(clone);pictures.push(clone);}
        if(!reduced)for(const picture of pictures)
          picture.animate([{opacity:0,transform:'scale(.89)'},{opacity:1,transform:'scale(1)'}],{duration:480,easing:'ease-out'});
        illuminate(windowEl,editionFile(ins.sections[S.k].still,edition),400);
        gleam.style.width=gleam.style.height='100%';
        gleam.style.left=gleam.style.top='0';gleam.style.transform='';
        focus=key;
      }
      const r=details.subject, full=S.k===2, mobile=details.portrait;
      if(full)turnProfile(S,ins,edition);
      const pair=full?details.pair:null;
      const angle=pair?.angle||0;
      const rad=angle*Math.PI/180;
      const width=pair?pair.length*(ins.id==='metz-scissors'?1.155:1.07):full?Math.min(r.w/(Math.cos(rad)+.21*Math.sin(rad)),r.h/(.225*Math.cos(rad)+Math.sin(rad))):
        Math.min(r.w*(mobile?1.39:1.41),r.h*1.89);
      const height=width/(full?4:1.6);
      const dx=full?0:S.k===1?(mobile?-.006:.016):mobile?.132:.068;
      const upper=pair?pair.toolY-height/2:r.y+(r.h-height)/2;
      if(!full)plate.style.setProperty('--image-bottom',Math.max(details.fadeBottom,vh-(upper+height))+'px');
      else plate.style.removeProperty('--image-bottom');
      setRect(windowEl,pair?pair.toolX-width/2:r.x+r.w/2-width/2+dx*width,upper,width,height);
      windowEl.style.transform='rotate('+angle+'deg)';
      windowEl.style.maskImage=full?'none':S.k===0?
        'linear-gradient(to left, transparent, black 10%),linear-gradient(to top,transparent,#0004 6%,#000 21%)':
        'linear-gradient(to right,transparent,black 16%,black 94%,transparent),linear-gradient(to bottom,transparent,#000 13%,#000 85%,transparent)';
      if(!full)mist.style.cssText=windowEl.style.cssText;
      plate.style.opacity=smoothstep(0,.5,S.tr.t);
    }else{
      plate.style.opacity=S.tr&&!S.tr.switching?1-smoothstep(0,.32,S.tr.t):0;
      if(!S.tr||S.tr.t>.32)releaseTurn();
      focus='';
    }
  }
  return {kind:'dom',ready,lamp,get readyForFilm(){return !movieOn||failed||movie.readyState>=2;},setSize,render,overDisplay,start,rewind,settle,releaseTurn,get openPose(){return movieOn&&!failed;},get settled(){return !movieOn||ended||failed;},setFrame:f=>details=f,slotsPx:S=>hitSlots(N,S.row,aspect,vh,S.elapsed,reduced?0:1)};
}
