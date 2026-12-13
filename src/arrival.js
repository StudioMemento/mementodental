import {clamp,smoothstep,lerp,heroFrame} from './layout.js';

// The lamp, arm and upholstery lie on different planes. Let the closest
// joint move past the seat before the lens reaches the catalogue view.
export const gate=heroFrame(1344,1008,true);
export const endTime=3.06;
const rad=Math.PI/180;
export function arrival(seconds){
  const u=clamp(seconds/endTime,0,1);
  // Start under the outgoing signature. Decelerate into the exact rest
  // pose without a spring, a cut, or residual roll on the live display.
  const orbit=1-smoothstep(-.072,1,u);
  const lift=16*u*u*(1-u)*(1-u);
  const close=1-smoothstep(.04,.89,u);
  const zoom=1+1.80*close*close;
  const invRadius=lerp(2*Math.tan(4*rad)/gate.H,1/3.43,orbit);
  return {yaw:65*rad*orbit,pitch:rad*(12*orbit-8*lift),zoom,
          pull:close,distance:1/invRadius,offsetY:.258*close+.097*lift,
          offsetX:-.098*close,offsetZ:.154*close};
}
export function frameScale(seconds,aspect){
  const {zoom}=arrival(seconds);
  const portrait=1+.49*(1-smoothstep(.055,.54,seconds/endTime));
  return lerp(portrait,zoom,smoothstep(.93,1.76,aspect));
}


// Preserve perspective on all four corners of the articulated monitor.
// The returned matrix maps a w-by-h element (origin top left) onto a quad
// measured from its own centre. The live row still uses its native aspect.
export function screenProjection([x0,y0,x1,y1,x2,y2,x3,y3],w,h){
  const ax=x1-x2,ay=y1-y2,bx=x3-x2,by=y3-y2;
  const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3;
  const det=ax*by-ay*bx;
  if(Math.abs(det)<.00001||w<=0||h<=0)return null;
  const g=(dx*by-dy*bx)/det,k=(ax*dy-ay*dx)/det;
  return [(x1*(1+g)-x0)/w,(y1*(1+g)-y0)/w,0,g/w,
          (x3*(1+k)-x0)/h,(y3*(1+k)-y0)/h,0,k/h,
          0,0,1,0,x0,y0,0,1];
}

export function projectFrame(clip,source,index,aspect){
  const z=frameScale(index/source.fps,aspect);
  const x=source.w/2,y=source.h/2;
  const k=clip.k*z;
  const X=u=>clip.left+x*clip.k+(u-x)*k;
  const Y=v=>clip.top+y*clip.k+(v-y)*k;
  const [cx,cy,w,h,angle]=source.frames[index];
  const [lx,ly,light]=source.lights[index];
  const gw=w*k,gh=h*k;
  const corners=source.quad[index].map((p,i)=>(p-(i%2?cy:cx))*k);
  return {z,gx:X(cx),gy:Y(cy),gw,gh,angle,
          matrix:screenProjection(corners,gw,gh),
          bulb:[X(lx),Y(ly),light]};
}

