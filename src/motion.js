import {lap} from './precision.js';
import {wrap,wrapRel,clamp,smoothstep,lerp} from './layout.js';
export const ease = t => t*t*t*(10+t*(-15+6*t));
export const nearest = (index,row,n)=>row+wrapRel(index-row,n);
export const createState = () => ({
  mode:'hero',p:0,pTarget:0,elapsed:0,speed:.34,row:0,rowTarget:0,presence:1,k:0,spin:0,spinTarget:0,dragging:false,paused:false,pauseUntil:0,
  tr:null,id:0,travel:null,glide:null
});
export function travel(S,to,duration,now) {
  S.mode='hero'; S.pTarget=to; S.tr=null; S.presence=1;
  S.travel={from:S.p,to,duration,now};
}
export function focusRow(S,row,ms,now,velocity=0){
  S.rowTarget=Math.round(row);
  const delta=S.rowTarget-S.row;
  // A monotone Hermite segment matches the release speed when possible.
  // Limit the tangent so a flick cannot overshoot the next slot.
  const tangent=delta?clamp(velocity*ms/delta,0,2.4):0;
  S.glide={from:S.row,to:S.rowTarget,ms,now,tangent};
}

// Only one physical instrument can occupy the inspection area. When a
// second swipe interrupts this hand-off, start at its exact visible pose.
export function productPhase(tr){
  if(!tr?.switching||tr.t>=1)return {index:tr?.i,alpha:1,offset:0,out:false};
  const out=tr.t<tr.cut;
  const u=out?tr.t/tr.cut:(tr.t-tr.cut)/(1-tr.cut);
  const k=smoothstep(0,1,u);
  return out?{index:tr.from,alpha:tr.startAlpha*(1-k),
    offset:lerp(tr.startX,-tr.dir*.055,k),out:true}
    :{index:tr.i,alpha:smoothstep(0,.82,u),offset:tr.dir*.055*(1-k),out:false};
}

// The axis is the longitudinal X axis of the actual glTF model. The roll
// slows down at the extremes to keep the engraved side in view.
export function axialRoll(id,chapter,seconds,reduced=false){
  if(reduced||chapter>1||seconds<=0)return 0;
  const degrees=chapter===1?(id==='dental-tweezers'?17:24):
    (id==='mouth-mirror'?22:id==='metz-scissors'?30:36);
  const t=seconds-.66*(1-Math.exp(-seconds/.66));
  return degrees*Math.PI/180*Math.sin(2*Math.PI*t/(chapter===0?18:16));
}
export function transition(S,index,chapter,n,now,reduced=false,advance=false){
  const opening=chapter!==null;
  const switching=opening&&S.mode==='product'&&S.tr.i!==index;
  const origin=S.tr,old=productPhase(origin);
  const prev=S.mode==='product'?(switching?old.index:S.tr?.i):null;
  const dir=switching?Math.sign(wrapRel(index-origin.i,n))||1:1;
  const leave=switching?Math.round(235*Math.sqrt(old.alpha)):0;
  S.mode=opening?'product':'carousel';
  S.k=chapter??0; S.p=S.pTarget=1; S.travel=null;
  if(!switching||chapter!==2){S.spin=S.spinTarget=0;S.paused=false;}
  S.pauseUntil=now+(!reduced&&chapter===2?1230:0);
  S.tr={id:++S.id,i:index,to:opening?{kind:'sec',k:chapter}:{kind:'row'},
    now,t:0,from:prev,switching,advance,fromPresence:S.presence,dir,
    cut:leave/(leave+385),startAlpha:old.alpha,startX:old.offset,
    ms:reduced?0:switching?leave+385:opening?(prev===null?1070:910):advance?1080:860};
  const home=nearest(index,S.row,n);
  focusRow(S,home+(advance?1:0),reduced?0:advance?680:switching?Math.min(665,355+64*Math.abs(home-S.row)):480,now+(advance&&!reduced?340:0));
}
export function advanceDetail(S,dir,n,now,reduced){
  if(S.mode!=='product') return;
  const to=S.k+dir;
  transition(S,S.tr.i,to<0||to>2?null:to,n,now,reduced,to>2);
}
export function updateMotion(S,now,dt,reduced){
  if(S.mode==='hero'){
    if(S.travel){
      const f=S.travel,g=f.duration?clamp((now-f.now)/f.duration,0,1):1;
      S.p=lerp(f.from,f.to,g*g*(3-2*g));
      if(g===1) S.travel=null;
    }else{
      S.p+=(S.pTarget-S.p)*(reduced?1:1-Math.exp(-dt/.092));
      if(Math.abs(S.p-S.pTarget)<.0008) S.p=S.pTarget;
    }
    if(S.p>=.999&&S.pTarget===1){S.p=1; S.travel=null; S.mode='carousel';}
  }
  if(S.glide&&!S.dragging){
    const g=S.glide,a=reduced||!g.ms?1:clamp((now-g.now)/g.ms,0,1);
    S.row=lerp(g.from,g.to,a*a*(3-2*a)+(g.tangent||0)*a*(1-a)*(1-a));
    if(a===1){S.row=g.to; S.glide=null;}
  }
  if(S.tr&&S.tr.t<1){
    const tr=S.tr;
    tr.t=tr.ms?clamp((now-tr.now)/tr.ms,0,1):1;
    S.presence=lerp(tr.fromPresence,S.mode==='product'?0:1,smoothstep(.04,.77,tr.t));
  }
  if(S.mode==='product'&&S.k<2&&S.tr.t===1&&!reduced)S.tr.idle=(S.tr.idle||0)+dt;
  S.spin+=(S.spinTarget-S.spin)*(reduced?1:1-Math.exp(-dt/.115));
  if(Math.abs(S.spin-S.spinTarget)<.0001) S.spin=S.spinTarget;
}
// A drag takes over the same phase as the motor, without a return to zero.
export function advanceTray(S,now,dt,reduced,hold=false){
  if(S.mode!=='product'||S.k!==2||S.tr.t<1||hold||reduced||S.paused||now<S.pauseUntil)return;
  const speed=smoothstep(0,480,now-S.pauseUntil)*2*Math.PI/lap;
  const angle=speed*dt;
  S.spin+=angle;S.spinTarget+=angle;
}
// One continuous phase for the chair, the push through the screen and the
// carousel. Only a physical gesture or an explicit selection owns the row.
export function advanceCollection(S,dt,reduced=false,held=false){
  if(reduced)return;
  S.elapsed+=dt;
  if(S.mode==='product'||held||S.dragging||S.glide||S.tr?.t<1){
    S.speed=0;
    return;
  }
  const rate=lerp(.34,.214,smoothstep(.05,.97,S.p));
  const lag=Math.exp(-dt/.29);
  const delta=rate*dt+(S.speed-rate)*.29*(1-lag);
  S.speed=rate+(S.speed-rate)*lag;
  S.row+=delta;
  S.rowTarget=S.row;
}
export function fling(start,velocity,slot,n){
  return Math.round(start+clamp(velocity*140/slot,-Math.min(n/2,2.55),Math.min(n/2,2.55)));
}
export const indexOfRow=(S,n)=>wrap(Math.round(S.row),n);
