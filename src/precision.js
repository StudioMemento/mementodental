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

// A round revolution changes the silhouette of a rectangular tray. Fit the
// front wall, rear wall and both ends of the lid to a common protected area.
// The gradual change of camera elevation limits the dolly at quarter-turns.
export function projection(frame,p,angle,flat=false) {
  const box=frame.subject, c=Math.cos(angle),s=Math.sin(angle);
  const tilt=(49+17*s*s-4*(1-c))*Math.PI/180;
  const b=Math.sin(tilt),a=Math.cos(tilt);
  const focal=flat?Infinity:frame.vh/(2*Math.tan(11*Math.PI/180));
  const ax=box.x+box.w*.5,ay=box.y+box.h*.5;
  const dx=ax-frame.vw/2,dy=frame.vh/2-ay;
  // Homogeneous half-spaces for a perspective projection. Each radius is a
  // smooth upper bound on the rounded footprint, avoiding jumps at 0 and 90.
  const extent=(x,y,z)=>{
    const u=Math.hypot(x*c+y*s,.034),v=Math.hypot(y*c-x*s,.034);
    const r=.134;
    const rect=(p.w*.5-r)*u+(p.d*.5-r)*v+r*Math.hypot(x,y)+Math.max(z*.077,-z*.05);
    const hinge=(y*c-x*s)*p.hinge+z*p.z;
    const lip=Math.max(0,(y*c-x*s)*Math.cos(p.a)+z*Math.sin(p.a))*p.b;
    const shell=p.L*.5*u+hinge+lip+Math.max(0,((y*c-x*s)*Math.sin(p.a)-z*Math.cos(p.a))*p.cover);
    const closed=p.L*.5*u+(y*c-x*s)*p.front+p.b*.5*v+Math.max(0,z*(p.z+p.cover));
    const largest=Math.max(rect,shell,closed);
    return largest+.024*Math.log(Math.exp((rect-largest)/.024)+Math.exp((shell-largest)/.024)+Math.exp((closed-largest)/.024));
  };
  const maxY=(sign,limit)=>extent(0,sign*a-limit/focal*b,sign*b+limit/focal*a);
  const maxX=(sign,limit)=>extent(sign,-limit/focal*b,limit/focal*a);
  const top=maxY(1,box.h/2+dy),bottom=maxY(-1,box.h/2-dy);
  const right=maxX(1,box.w/2+dx),left=maxX(-1,box.w/2-dx);
  const h=box.h/(top+bottom),w=box.w/(right+left);
  const unit=Math.min(h,w)*.966/(1+Math.pow(Math.min(h,w)/Math.max(h,w),14))**(1/14);
  return {x:ax+(left-right)*unit*.5,y:ay+(top-bottom)*unit*.5,unit,
          tilt,c,s,a,b,focal,angle};
}

export function projectPoint(f,t,x,y,z) {
  const k=t.unit,q=t.s*x+t.c*y;
  const depth=k*(t.a*z-t.b*q);
  const perspective=1/(1-depth/t.focal);
  return [f.vw/2+perspective*(t.x-f.vw/2+k*(t.c*x-t.s*y)),
    f.vh/2+perspective*(t.y-f.vh/2-k*(t.a*q+t.b*z))];
}
