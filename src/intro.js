import {smoothstep as smooth,clamp} from './layout.js';

const lines=['Dental precision, up close.','Concept and design by Memento Studio.'];
const breakAt=[2,4];
// Text and letter drawing have their own clock. Only the first usable
// view can hold the signature, never an instrument, case or alternate finish.
export const introTiming={first:1.02,start:2.38,hold:3.47,grace:.62,roll:.19,uncover:.68,duration:3.12,rate:1.34};
export function letterPhase(i,t){
  const n=i-2;
  const start=introTiming.start+(i<2?.05*i:.13+n*.046+(n>=7?.046:0));
  return {trace:smooth(0,.222,t-start),solid:smooth(.04,.246,t-start)};
}
export function shotPhase(elapsed){
  const t=(elapsed-introTiming.roll)*introTiming.rate;
  return {signature:1-smooth(.015,.39,elapsed),
    room:.26*smooth(.0,.76,t)+.74*smooth(1.29,2.89,t),cover:1-smooth(.13,introTiming.uncover,elapsed),
    time:Math.max(0,t),visible:t>=0,done:t>=introTiming.duration};
}
export function advanceOpening(timer,dt,loaded){
  // Foreground time must include long animation frames. Tabs in the
  // background stop the clock via visibilitychange, not this safety cap.
  const delta=clamp(dt,0,1);
  const old=timer.lead;
  timer.lead=Math.min(introTiming.hold,old+delta);
  const left=Math.max(0,delta-(timer.lead-old));
  if(timer.lead>=introTiming.hold){
    const remaining=Math.max(0,introTiming.grace-(timer.wait||0));
    timer.wait=(timer.wait||0)+left;
    if(loaded||timer.shot>0)timer.shot+=left;
    else timer.shot+=Math.max(0,left-remaining);
  }
  return shotPhase(timer.shot);
}
function typeLine(el,index) {
  const full=lines[index],words=full.split(' ');
  el.setAttribute('aria-label',full);
  el.replaceChildren();
  return words.map((text,i)=>{
    const word=document.createElement('span');
    word.className=index===1&&i>=4?'sw studio':'sw';
    word.setAttribute('aria-hidden','true');
    word.textContent=text;
    if(i===breakAt[index])el.append(document.createElement('br'));
    el.append(word);
    if(i!==words.length-1)el.append(document.createTextNode(' '));
    return {word,text};
  });
}
export function createIntro({reduced,onFinish}){
  const $=q=>document.querySelector(q);
  const panel=$('#prologue'),main=$('main'),line=$('#intro-copy'),logo=$('#signature');
  const idle=$('#idle'),lamp=$('.lamp'),glyphs=[...logo.querySelectorAll('path')];
  let active=false,previous=0,runs=[],lastIndex=-1;
  let timer={lead:0,shot:0};
  function resize(){
    if(!active)return;
    const w=innerWidth,h=innerHeight;
    logo.style.width=Math.min(700,w*(w<700?.78:.56),h*1.04)+'px';
  }
  function show(){
    if(reduced||active)return;
    active=true;previous=performance.now();lastIndex=-1;timer={lead:0,shot:0};
    panel.hidden=false;panel.style.opacity='1';
    main.inert=true;main.setAttribute('aria-busy','true');
    document.body.classList.add('opening');
    document.body.style.setProperty('--room',0);
    logo.classList.remove('waiting');logo.style.opacity='0';logo.style.scale='1';
    line.style.opacity='0';idle.hidden=true;
    for(const path of glyphs){path.style.opacity=0;delete path.dataset.phase;}
    resize();
  }
  function finish(){
    if(!active)return;
    active=false;main.inert=false;main.removeAttribute('aria-busy');
    panel.hidden=true;document.body.classList.remove('opening');
    document.body.style.removeProperty('--room');
    onFinish();
  }
  document.addEventListener('visibilitychange',()=>previous=0);
  function renderType(i,t){
    if(i!==lastIndex){runs=typeLine(line,i);lastIndex=i;}
    const end=i===0?introTiming.first:introTiming.start-introTiming.first;
    const fade=smooth(end-.22,end,t);
    line.style.opacity=1-fade;
    line.style.transform='translate3d(0,'+(-fade*10)+'px,0)';
    for(let n=0;n<runs.length;n++){
      const c=runs[n];if(c.done)continue;
      const u=clamp((t-.039*n)/.276,0,1),e=1-(1-u)**3;
      c.word.style.opacity=e;
      c.word.style.transform='translateY('+((1-e)*.24)+'em)';
      c.word.style.filter='blur('+(1-e)*4+'px)';
      if(u===1){c.done=true;c.word.removeAttribute('style');}
    }
  }
  function assemble(t){
    for(let i=0;i<glyphs.length;i++){
      const path=glyphs[i],{trace,solid}=letterPhase(i,t);
      const state=trace===0?'empty':solid===1?'solid':'forming';
      if(state!=='forming'&&path.dataset.phase===state)continue;
      path.dataset.phase=state;
      const style=path.style;
      style.opacity=String(Math.min(1,trace*4));
      style.strokeDashoffset=String(1-trace);
      style.fillOpacity=String(solid);
      style.strokeOpacity=String((1-solid)*.94);
      const shift=(1-solid)*12;
      style.transform=i<2?'translateX('+(-shift*2.7)+'px)':'translateY('+shift+'px)';
    }
  }
  function frame(now,loaded){
    if(!active)return null;
    if(document.hidden){previous=0;return null;}
    const phase=advanceOpening(timer,previous?(now-previous)/1000:0,loaded);
    previous=now;
    const t=timer.lead;
    if(t<introTiming.start){
      renderType(t<introTiming.first?0:1,t<introTiming.first?t:t-introTiming.first);
      return null;
    }
    line.style.opacity='0';
    if(phase.signature>0)assemble(t);
    logo.classList.toggle('waiting',t>=introTiming.hold&&!timer.shot);
    logo.style.opacity=String(phase.signature);
    logo.style.scale=String(1+.021*(1-phase.signature));
    panel.style.opacity=String(phase.cover);
    if(!phase.visible)return null;
    document.body.style.setProperty('--room',phase.room.toFixed(4));
    return phase;
  }
  // The light follows the projected position of the moving bulb. The same
  // anchors are sampled from the 3D camera for the lightweight renderer.
  let previousLamp='';
  function practical(point){
    if(!point||point.light<.001){idle.hidden=true;previousLamp='';return;}
    const x=point.x.toFixed(2),y=point.y.toFixed(2),a=point.light.toFixed(3);
    const key=x+'/'+y+'/'+a;
    if(previousLamp===key)return;
    idle.hidden=false;previousLamp=key;
    lamp.style.left=x+'px';lamp.style.top=y+'px';idle.style.opacity=a;
  }
  return {show,finish,resize,frame,practical,get active(){return active;}};
}
