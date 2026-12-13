// All dimensions are local to the tray. The measured instrument spans [-1,1].
// XY is the fabric plane. +Y points to the hinge and +Z out of the tray.
const models={
  // Case width, tool roll in radians, clearance underneath the spindle.
  coricama:[.306,.49,.043], 'mouth-mirror':[.392,.02,.069],
  'metz-scissors':[.648,.08,.066], 'sickle-probe':[.306,.115,.039],
  'dental-tweezers':[.34,-.64,.091], 'angled-probe':[.306,.115,.037],
  'curved-probe':[.306,.115,.037], 'scaler-13-14':[.33,.49,.056],
  'composite-scalpel':[.324,.115,.027], scalpel:[.306,.115,.037],
  'dissecting-scalpel':[.306,.115,.037]
};
export const lap=35;
const plans=new Map();
export function kit(id) {
  if(plans.has(id))return plans.get(id);
  const [b,roll,drop]=models[id];
  const w=2.91,L=2.195,gap=.207+Math.max(0,drop-.044)*1.48;
  const a=(b>.5?50:53)*Math.PI/180,edge=.052;
  const pad=.126;
  const d=2*(b+pad)+gap+b*Math.cos(a)+edge;
  const front=-d/2+pad+b/2;
  const rear=front+b+gap;
  const hinge=rear+b/2;
  const z=Math.max(.069,drop+.028);
  const toolZ=Math.max(drop+.010,z-.007);
  const cover=Math.max(.043,drop+.016);
  const plan={id,w,d,b,L,roll,front,rear,hinge,a,z,toolZ,cover,
    linen:'assets/precision/linen-'+Math.round(b*1000)+'.webp',
    lining:'assets/precision/lining-'+Math.round(b*1000)+'.webp'};
  plans.set(id,plan);
  return plan;
}

// Frame the swept solid ONCE. At every angle, a vertex at radius R lies
// on the same circle. Its support against a frustum plane is independent
// of azimuth. Include the raised back of the lid and the rolled tray edge.
const gates=new WeakMap();
function fixedGate(frame,p,flat){
  let cache=gates.get(frame);
  if(!cache)gates.set(frame,cache=new Map());
  const key=p.id+(flat?'-flat':'');
  if(cache.has(key))return cache.get(key);
  const box=frame.subject;
  const tilt=(frame.portrait?47:frame.short?59:56)*Math.PI/180;
  const b=Math.sin(tilt),a=Math.cos(tilt);
  const focal=flat?Infinity:frame.vh/(2*Math.tan(11*Math.PI/180));
  const ax=box.x+box.w*.5,ay=box.y+box.h*.5;
  const dx=ax-frame.vw/2,dy=frame.vh/2-ay;
  const circles=[];
  const ring=(x,y,r,z)=>circles.push([Math.hypot(x-r,Math.abs(y)-r)+r,z]);
  for(const z of [-.053,.06])ring(p.w/2,p.d/2,.154,z);
  for(const y of [p.front,p.rear]){
    for(const z of [0,p.z+(y===p.front?p.cover+.002:.025)])
      ring(p.L/2,Math.abs(y)+p.b/2,.053,z);
  }
  for(const l of [0,p.b])for(const offset of [-.002,p.cover]){
    ring(p.L/2,p.hinge+.002+l*Math.cos(p.a)+offset*Math.sin(p.a),
      0,p.z+l*Math.sin(p.a)-offset*Math.cos(p.a));
  }
  function extent(x,y,z){
    let m=0;
    const d=Math.hypot(x,y);
    for(const [r,h] of circles)m=Math.max(m,r*d+z*h);
    return m;
  }
  const maxY=(sign,limit)=>extent(0,sign*a-limit/focal*b,sign*b+limit/focal*a);
  const maxX=(sign,limit)=>extent(sign,-limit/focal*b,limit/focal*a);
  const top=maxY(1,box.h/2+dy),bottom=maxY(-1,box.h/2-dy);
  const right=maxX(1,box.w/2+dx),left=maxX(-1,box.w/2-dx);
  const unit=Math.min(box.h/(top+bottom),box.w/(right+left))*.979;
  const gate={x:ax+(left-right)*unit*.5,y:ay+(top-bottom)*unit*.5,unit,tilt,a,b,focal};
  cache.set(key,gate);
  return gate;
}
export function projection(frame,p,angle,flat=false) {
  const g=fixedGate(frame,p,flat);
  return {...g,c:Math.cos(angle),s:Math.sin(angle),angle};
}

export function projectPoint(f,t,x,y,z) {
  const k=t.unit,q=t.s*x+t.c*y;
  const depth=k*(t.a*z-t.b*q);
  const perspective=1/(1-depth/t.focal);
  return [f.vw/2+perspective*(t.x-f.vw/2+k*(t.c*x-t.s*y)),
    f.vh/2+perspective*(t.y-f.vh/2-k*(t.a*q+t.b*z))];
}
