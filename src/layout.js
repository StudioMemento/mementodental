// Layout maths shared by the WebGL view and the no-WebGL fallback.

// Hero camera, read from master/Workstation-Studio.blend (scene camera, orthographic, 1680 × 1120,
// ortho_scale 3.35) and converted from Blender Z-up to glTF Y-up.
export const HERO = {
  camPos: [-3.405, 2.19, 1.8],
  quat: [-0.141472, -0.514972, -0.086628, 0.841002],
  orthoW: 3.35,
  orthoH: 3.35 * (1120 / 1680),
  lens: 1.095,
  axisDepth: 4.126,                 // depth of the workstation centre along the camera axis
  subject: { cx: 0.53, cy: 0.526, w: 0.70, h: 0.875 } // workstation box inside the render frame
};

// The reference has a 2:1 frame. Keep the product on the optical
// axis and reserve a separate line of air above and below the silhouette.
// The 4:3 master registers the film, the lamp and the live display.
export function heroFrame(vw,vh,master=false){
  const s=HERO.subject,stacked=!master&&vw/vh<=1.09;
  const sw=s.w*HERO.orthoW,sh=s.h*HERO.orthoH;
  const top=master?clamp(vh*.115,49,146):Math.max(vh*.105,Math.min(62,Math.max(45,.098*vh)));
  const bottom=master?clamp(vh*.137,62,151):Math.max(vh*.147,Math.min(80,Math.max(58,.145*vh)));
  const availW=vw*(master?.909:stacked?.934:.907);
  const availH=Math.max(80,vh-top-bottom);
  const k=Math.min(availW/(sw*HERO.lens),availH/sh);
  const ax=vw*.5,ay=master?top+availH*.5:stacked?Math.min(top+availH-sh*k*.5,Math.max(top+sh*k*.5,vh*.51)):top+availH*.5;
  const ox=(s.cx-.5)*HERO.orthoW+(vw*.5-ax)/k;
  const oy=-(s.cy-.5)*HERO.orthoH+(ay-vh*.5)/k;
  const still = {
    width: HERO.orthoW * k,
    height: HERO.orthoH * k,
    left: vw / 2 - ox * k - (HERO.orthoW * k) / 2,
    top: vh / 2 + oy * k - (HERO.orthoH * k) / 2
  };
  return { k, H:vh/k, ox, oy, ax, ay, width:sw*HERO.lens*k, height:sh*k, stacked, still };
}

export const wrap = (v, n) => ((v % n) + n) % n;
export const wrapRel = (v, n) => { const w = wrap(v + n / 2, n) - n / 2; return w; };
export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// The row is measured in units of viewport height. h is the physical
// length along the shaft, not the height of its bounding rectangle.
export function carouselMetrics(aspect,height=870){
  const portrait=aspect<=1,short=!portrait&&height<=600;
  const roll=portrait?clamp(aspect*46,15,28):clamp(34+(aspect-1)*11,34,48);
  const formerReserve=short?clamp(height*.253,84,135):portrait?clamp(height*.193,119,190):clamp(height*.205,139,251);
  const formerTop=short?clamp(height*.133,46,74):clamp(height*.115,65,136);
  const reserve=short?clamp(height*.232,83,128):portrait?clamp(height*.178,110,184):clamp(height*.182,116,238)+Math.max(0,height-1440)*.021;
  const top=short?clamp(height*.11,44,65):clamp(height*.094,56,105);
  const room=Math.max(.25,(height-top-reserve)/height);
  // Keep the focus gain even when the caption or icon reaches its size cap.
  const idleRoom=Math.min(room/1.065,Math.max(.25,(height-formerTop-formerReserve)/height));
  const spacing=aspect*(portrait?.333:.209);
  const baseY=(reserve-top)/(2*height);
  const idleMax=portrait?Math.min(.71,aspect*1.52):Math.min(1.038,aspect*.87);
  return {room,spacing,baseY,roll,halfW:aspect/2,portrait,maxH:idleMax*1.065,reserve,top,idleRoom,idleMax};
}
const DEG=Math.PI/180;
// Every tool has its own phase. Pitch, yaw and roll are all bounded by 10°.
// Keep the orientation independent of the row index so wrapping is seamless.
export function oscillation(i,time,motion=1){
  const a=i*2.39996323,r=DEG*10*motion;
  return {pitch:r*Math.sin(.63*time+a),yaw:r*Math.sin(.49*time+1.4+a*.79),
          roll:r*Math.sin(.415*time+.43+.52*Math.sin(a))};
}
export function carouselSlot(rel,aspect,time,motion=1,height=870,travel=1,i=0) {
  const m=carouselMetrics(aspect,height),a=Math.abs(rel),spin=oscillation(i,time,motion);
  const side=smoothstep(.03,1.08,a),outer=smoothstep(1,2.4,a);
  const s=1-(m.portrait?.341:.225)*side-.148*outer;
  const lift=m.portrait?-.025*side:clamp(-rel,-1.5,2)*.021+.019*side;
  const flutter=motion*.005*Math.cos(time*.51-i*1.48);
  const blend=smoothstep(.13,.96,travel),gate=Math.max(1,aspect/1.665);
  const base=(m.roll-(m.portrait?9.8:2.1)*side)*DEG;
  const tilt=base+spin.roll;
  // As the tool rolls, use the projected vertical envelope. Keep a little
  // extra clearance for the scissor rings and the mirror at the extremes.
  const projected=Math.abs(Math.cos(tilt))+.133*Math.abs(Math.sin(tilt));
  // Reserve the space freed by the old pill for a 6.5% central lift.
  // Continuous in both value and slope, including when the row wraps.
  const neutral=Math.min(m.idleRoom/projected,m.idleMax);
  const focus=1-smoothstep(0,.82,a);
  const itemH=lerp(neutral,Math.min(m.room/projected,m.maxH,neutral*1.065),focus);
  return {
    x:rel*lerp(.305*gate,m.spacing,blend),
    y:lerp(0,m.baseY+lift+flutter,blend),
    h:lerp((.71-side*.093-outer*.066)*gate,itemH*s,blend),s,
    roll:lerp(6*DEG,base,blend)+spin.roll,pitch:spin.pitch,yaw:spin.yaw,
    fade:(.055*side+.081*outer)*blend
  };
}
// All pre-rendered passes share the same camera gate, including both X-ray poses.
export function plateFrame(vw,vh,w=1344,h=1008) {
  const dst=heroFrame(vw,vh),src=heroFrame(w,h,true),k=dst.k/src.k;
  return {k,left:dst.still.left-src.still.left*k,top:dst.still.top-src.still.top*k,width:w*k,height:h*k};
}
// Shared centre column. Give small screens 80%, tablets 70% and monitors
// 60% of the viewport, interpolating at breakpoints. Cap line length on wide screens.
export function contentWidth(vw,vh){
  const base=.80-.10*smoothstep(520,840,vw)-.10*smoothstep(1040,1480,vw);
  return Math.min(1440,vw*(vw>vh&&vh<=600?.86:base));
}
export function detailFrame(vw,vh,tw=0,th=0,safe=0,chapter=0){
  const portrait=vw<=vh||(vw<=740&&vh>=540);
  const short=!portrait&&vh<=600;
  const profile=chapter===2,centred=profile&&!portrait&&!short;
  const rh=short?clamp(.17*vh,46,89):clamp((portrait?.114:profile?.124:.142)*vh,55,157);
  const rb=Math.max(safe, short?7:clamp(.025*vh,12,39));
  const rail={h:rh,b:rb,width:short?vw*.48:Math.min(1160,vw*(portrait?.98:.78))};
  const top=short?47:clamp((centred?.096:.106)*vh,60,150);
  const centre=contentWidth(vw,vh);
  const zone=centre;
  const w=portrait?Math.min(centre,560):centred?Math.min(zone,920):Math.min(zone*.46,661);
  const x=portrait||centred?(vw-w)*.5:(vw-zone)*.5;
  const limit=vh-rh-rb;
  const tabs=clamp(vh*.063,40,65);
  const tabY=limit-tabs-clamp(vh*.022,7,30);
  const y=portrait?tabY-th-10:centred?top+2:
    Math.max(top,Math.min((short?vh-8:limit)-th-tabs-15,(top+limit-th)*.49-(short?6:14)));
  const text={x,y,w,h:th};
  let r;
  if(portrait)r={x:vw*.023,y:top,w:vw*.954,h:Math.max(58,y-top-9)};
  else if(centred){
    const sw=Math.min(zone*1.24,vw*.911),start=y+th+5;
    r={x:(vw-sw)/2,y:start,w:sw,h:Math.max(60,tabY-start-38)};
  }else{
    const start=vw*(short?.48:.498);
    r={x:start,y:top*.87,w:Math.min(vw*.495,zone*.708),h:Math.max(62,limit-top*.87-6)};
  }
  const fadeBottom=portrait?vh-y:rh+rb;
  const fadeSize=portrait?clamp(r.h*.32,66,182):clamp(vh*.145,44,174);
  return {name:portrait?'below':centred?'centre':'left',portrait,short,centred,profile,chapter,
    text,subject:r,rail,tabY,tabs,fadeBottom,fadeSize};
}
export function hitSlots(count,row,aspect,height,time,motion=1){
  const out=[],m=carouselMetrics(aspect,height);
  for(let i=0;i<count;i++){
    const rel=wrapRel(i-row,count),s=carouselSlot(rel,aspect,time,motion,height,1,i);
    if(Math.abs(s.x)>m.halfW+m.spacing)continue;
    const length=s.h*height,h=length*Math.cos(s.roll),cy=(.5-s.y)*height;
    out.push({i,rel,x:(m.halfW+s.x)*height,w:m.spacing*height,cy,length,top:cy-h/2,h,roll:s.roll});
  }
  return out;
}
// Distance to a finite, tilted segment. The tips of a long diagonal tool
// remain tappable even when they extend into the next item's column.
export function nearestSlot(slots,x,y){
  let hit=null,best=Infinity;
  for(const s of slots){
    const dx=x-s.x,dy=y-s.cy,sn=Math.sin(s.roll),cs=Math.cos(s.roll);
    const across=dx*cs-dy*sn,along=dx*sn+dy*cs;
    const over=Math.max(0,Math.abs(along)-s.length/2);
    const distance=Math.hypot(across,over);
    if(distance<best&&over<32&&distance<Math.max(27,Math.min(s.length*.113,s.w*cs*.47))){best=distance;hit=s;}
  }
  return hit;
}

// One turn of a real mesh is sampled into a 4 × 8 sheet for browsers
// without WebGL. Use the high-resolution still again at each full turn.
export function orbitFrame(angle){
  const n=wrap(Math.round(angle*16/Math.PI),32);
  return {n,x:(n%4)*1024,y:Math.floor(n/4)*256};
}

// The open length of the instrument sets the size of its matching case.
// Use the swept envelope so the widest point still clears the case at 90°.
export function pairFrame(frame,id){
  const r=frame.subject;
  const tall=frame.portrait, compact=frame.short;
  const diameter=({'metz-scissors':.274,'mouth-mirror':.151,'dental-tweezers':.135,
    'scaler-13-14':.092,'sickle-probe':.10,'curved-probe':.094,
    'composite-scalpel':.101,'coricama':.053,'angled-probe':.06})[id]||.085;
  const lengthRatio=.835;
  const toolH=diameter*lengthRatio;
  const boxH=id==='metz-scissors'?.181:id==='mouth-mirror'?.159:.145;
  const turnReserve=tall?41:compact?33:0;
  const available=Math.max(32,r.h-turnReserve);
  const gap=.034;
  const depth=boxH+gap+toolH;
  const excess=available/r.w-depth;
  const angle=tall?-Math.min(28,Math.max(0,excess*46)):0;
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const width=Math.min(r.w/(.99*c+depth*Math.abs(s)),available/(depth*c+Math.abs(s)*.995));
  const cx=r.x+r.w/2,cy=r.y+available/2;
  const delta=width*(boxH+gap)*.5;
  const caseDelta=width*(toolH+gap)*.5;
  return {angle,width,length:width*lengthRatio,toolX:cx+s*delta,toolY:cy-c*delta,
    caseX:cx-s*caseDelta,caseY:cy+c*caseDelta,extent:width*(depth*c+Math.abs(s)*.995),
    turnY:frame.centred?frame.tabY-20:r.y+r.h-turnReserve/2};
}
