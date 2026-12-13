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
export function focusRow(S,row,ms,now){
  S.rowTarget=Math.round(row);
  S.glide={from:S.row,to:S.rowTarget,ms,now};
}
export function transition(S,index,chapter,n,now,reduced=false,advance=false){
  const opening=chapter!==null;
  const switching=opening&&S.mode==='product'&&S.tr.i!==index;
  const prev=S.mode==='product'?S.tr?.i:null;
  S.mode=opening?'product':'carousel';
  S.k=chapter??0; S.p=S.pTarget=1; S.travel=null;
  if(!switching||chapter!==2){S.spin=S.spinTarget=0;S.paused=false;}
  S.pauseUntil=now+(!reduced&&chapter===2?1230:0);
  S.tr={id:++S.id,i:index,to:opening?{kind:'sec',k:chapter}:{kind:'row'},
    now,t:0,from:prev,switching,advance,fromPresence:S.presence,
    ms:reduced?0:switching?760:opening?(prev===null?1070:910):advance?1080:860};
  const home=nearest(index,S.row,n);
  focusRow(S,home+(advance?1:0),reduced?0:advance?680:480,now+(advance&&!reduced?340:0));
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
    S.row=lerp(g.from,g.to,a<1?1-Math.pow(1-a,3)*(1+2.6*a):1);
    if(a===1){S.row=g.to; S.glide=null;}
  }
  if(S.tr&&S.tr.t<1){
    const tr=S.tr;
    tr.t=tr.ms?clamp((now-tr.now)/tr.ms,0,1):1;
    S.presence=lerp(tr.fromPresence,S.mode==='product'?0:1,smoothstep(.04,.77,tr.t));
  }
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
