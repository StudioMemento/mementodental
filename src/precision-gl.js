import * as T from 'three';
import {kit,projection} from './precision.js';
import {inserts} from './inserts.js';
import {caseFile} from './finishes.js';

// Each section is swept round a closed rounded rectangle. The rolled edge,
// inner return, cloth, moulded well and hinges share a single indexed draw.
const STEEL=0,EDGE=1,BODY=2,SEAM=3,TEXTILE=4,TOP=5,LINER=6,FOAM=7,WELL=8,TRIM=9;
const corners=16;
function loop(w,h,r,z=0){
  const pts=[];
  for(let side=0;side<4;side++){
    const x=(side===0||side===3?1:-1)*(w/2-r),y=(side<2?1:-1)*(h/2-r);
    for(let n=0;n<=corners;n++){
      const a=(side+n/corners)*Math.PI/2;
      pts.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);
    }
  }
  return pts;
}
export function assembly(p){
  const {w,d,L,b,cover,z,front,rear,a,hinge}=p;
  const pos=[],uv=[],kind=[],ids=[];
  let shift=0,raise=0,co=1,si=0;
  function space(y=0,height=0,angle=0){shift=y;raise=height;co=Math.cos(angle);si=Math.sin(angle);}
  function vertex(q,m,s=.5,t=.5){
    const [x,y,z]=q;pos.push(x,shift+y*co-z*si,raise+y*si+z*co);
    uv.push(s,t);kind.push(m);return kind.length-1;
  }
  function panel(w,h,r,k,m){
    const mid=vertex([0,0,k],m);
    const a=loop(w,h,r,k).map(v=>vertex(v,m,.5+v[0]/w,.5-v[1]/h));
    a.forEach((v,i)=>ids.push(mid,v,a[(i+1)%a.length]));
  }
  function strip(A,B,m){
    const row=A.map((v,i)=>[vertex(v,m),vertex(B[i],m)]);
    row.forEach(([a,b],i)=>{
      const [c,d]=row[(i+1)%row.length];
      ids.push(a,c,b,c,d,b);
    });
  }
  // [inset, height, appearance]. Reuse vertices along each fillet to keep
  // the highlight continuous while holding sharp machined seams.
  function shell(w,h,r,profile){
    let prev=null,first=null,lastType=-1;
    for(const [inset,k,m] of profile){
      const ring=loop(w-inset*2,h-inset*2,Math.max(.003,r-inset),k);
      if(prev){
        if(!first||m!==lastType)first=prev.map(q=>vertex(q,m));
        const other=ring.map(q=>vertex(q,m));
        first.forEach((v,i)=>{
          const j=(i+1)%first.length;
          ids.push(v,first[j],other[i],first[j],other[j],other[i]);
        });
        first=other;
      }
      lastType=m;prev=ring;
    }
  }
  const r=.162;
  shell(w,d,r,[
    [.041,-.052],[.023,-.05,STEEL],[.014,-.044,STEEL],[.009,-.032,STEEL],
    [.001,.036,STEEL],[.0001,.046,STEEL],[.002,.053,STEEL],
    [.006,.058,EDGE],[.012,.059,EDGE],[.018,.055,EDGE],[.021,.048,STEEL],
    [.027,.008,STEEL],[.034,-.012,STEEL],[.043,-.021,STEEL],[.063,-.027,STEEL]
  ]);
  panel(w-.079,d-.079,r-.039,-.05,STEEL);
  // Narrow piping high on the edge, with close contact on the inside wall.
  shell(w,d,r,[[.049,-.038],[.033,-.022,SEAM],[.032,-.01,BODY],[.041,-.002,BODY],[.052,0,BODY]]);
  panel(w-.103,d-.103,r-.052,.0002,TEXTILE);
  for(const y of [front,rear]){
    space(y);
    shell(L,b,.057,[
      [.018,0],[.008,.003,BODY],[.002,.009,BODY],[0,.016,BODY],
      [0,z-.019,BODY],[.0001,z-.014,TRIM],[.001,z-.01,TRIM],
      [.001,z-.008,SEAM],[.002,z-.003,BODY],[.006,z,EDGE],
      [.011,z+.001,EDGE],[.015,z,BODY],[.019,z-.004,BODY],[.022,z-.009,SEAM]
    ]);
    panel(L-.025,b-.025,.045,.002,WELL);
    if(y===rear){
      // A real open recess. Triangulate only up to the silhouette, leaving
      // the object and the dark bottom of the insert visible through it.
      const k=z-.009;
      const outside=loop(L-.042,b-.042,.036,k);
      const hole=inserts[p.id].map(([x,y])=>[x/10000,y/10000,k]);
      const vec=path=>path.map(q=>new T.Vector2(q[0],q[1]));
      const tris=T.ShapeUtils.triangulateShape(vec(outside),[vec(hole)]);
      const face=outside.concat(hole).map(v=>vertex(v,FOAM,.5+v[0]/L,.5-v[1]/b));
      for(const t of tris)ids.push(face[t[0]],face[t[1]],face[t[2]]);
      const inner=hole.map(q=>[q[0]*.997,q[1]*.969,k-.005]);
      strip(hole,inner,BODY);
      strip(inner,inner.map(q=>[q[0],q[1],.003]),WELL);
      panel(L-.04,b-.04,.034,.003,WELL);
    }
  }
  function lid(){
    shell(L,b,.057,[
      [.018,0],[.006,0,TRIM],[.001,.005,BODY],[0,.01,BODY],
      [.0001,cover-.013,BODY],[.002,cover-.007,BODY],[.005,cover-.002,TRIM],[.013,cover,TRIM]
    ]);
    panel(L-.024,b-.024,.045,cover,TOP);
    // Keep the seal inside the bright bevel and just below the return.
    // Coplanar faces at this angle can shimmer during a slow turn.
    panel(L-.034,b-.034,.04,.0012,SEAM);
  }
  space(front,z+.001);lid();
  // Hinge axis is the back edge of the open box. The exterior also carries
  // a complete print, readable from the reverse side during the revolution.
  space(hinge+.002+b*.5*Math.cos(a),
        z+b*.5*Math.sin(a),a-Math.PI);
  lid();
  panel(L-.024,b-.024,.045,-.0013,LINER);
  // Matched rounded hinge barrels.
  space();
  for(const x of [-.79,.79]){
    for(let j=0;j<3;j++){
      const turn=t=>Array.from({length:24},(_,i)=>{
        const u=Math.PI*2*i/24;
        return [x+t,hinge+.003+Math.cos(u)*.016,z-.006+Math.sin(u)*.016];
      });
      strip(turn(-.079+j*.054),turn(-.027+j*.054),j===1?TRIM:BODY);
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  mesh.setAttribute('part',new T.Float32BufferAttribute(kind,1));
  mesh.setIndex(ids);mesh.computeVertexNormals();mesh.computeBoundingSphere();
  return mesh;
}
const vertexShader=/*glsl*/`
attribute float part;
varying vec3 vN,vP;varying vec2 vUV;varying float vId;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vP=p.xyz;vN=normalMatrix*normal;vUV=uv;vId=part;
  gl_Position=projectionMatrix*p;
}`;
const fragmentShader=/*glsl*/`
uniform sampler2D faceMap,clothMap,linerMap;
uniform vec3 ready;
uniform float metal,reveal;
varying vec3 vN,vP;varying vec2 vUV;varying float vId;
float strip(float x,float s){return exp(-s*x*x);}
float grain(vec2 uv){vec3 a=fract(vec3(uv.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z)-.5;}
void main(){
  vec3 N=normalize(vN),V=normalize(-vP);
  vec3 R=reflect(-V,N);
  float x=vP.x,y=vP.y;
  float sheen=strip(x+.43*y+.61,.97)+.46*strip(x-.78*y-1.6,1.6);
  float n=abs(dot(N,V));
  float side=R.x*.85+R.y*.27+R.z*.49+x*.47-y*.27;
  // Broad studio cards, thin rim returns and a black flag reflected in steel.
  float soft=strip(side+.34,9.)*.72+strip(side-.89,17.)*.52;
  float line=strip(side+.73,98.)*.88+strip(side-.45,195.)*.55;
  float value=.038+.14*sheen+.09*abs(R.y)+soft+line;
  value*=.29+.71*smoothstep(.02,.23,abs(side-.11));
  value+=.44*pow(1.-n,3.);
  vec3 chrome=vec3(.932,.97,1.02)*value*mix(.49,1.,smoothstep(.0,.63,abs(N.y)));
  vec3 result;
  float tiny=grain(gl_FragCoord.xy);
  if(vId<1.5){
    result=chrome*mix(.72,1.72,step(.5,vId));
  }else if(vId<2.5){
    result=vec3(.008,.010,.014)+chrome*.039;
  }else if(vId<3.5){
    result=vec3(.0026,.003,.0039);
  }else if(vId<4.5){
    vec3 surface=mix(vec3(.32,.33,.365),texture2D(clothMap,vUV).rgb,ready.x);
    result=pow(max(vec3(.001),surface),vec3(2.16))*(.66+.41*sheen);
    result*=1.+tiny*.042;
  }else if(vId<5.5){
    vec3 ink=mix(vec3(.11,.12,.14),texture2D(faceMap,vUV).rgb,ready.y);
    float v=max(ink.r,ink.b);
    result=pow(ink,vec3(2.24))*(.82+.66*sheen+1.4*smoothstep(.30,.87,v));
    result+=.003*sheen+pow(1.-n,3.)*vec3(.023,.026,.031);
  }else if(vId<6.5){
    vec3 inside=mix(vec3(.08),texture2D(linerMap,vec2(vUV.x,1.-vUV.y)).rgb,ready.z);
    result=pow(inside,vec3(2.06))*(1.12+sheen*.56);
  }else if(vId<7.5){
    float lip=smoothstep(.45,.497,max(abs(vUV.x-.5),abs(vUV.y-.5)));
    result=vec3(.016,.0175,.021)*(.89+.41*sheen+.19*tiny)*(1.-.49*lip);
  }else if(vId<8.5){
    result=vec3(.002,.0024,.0032)*(1.+tiny*.13);
  }else{
    result=chrome*mix(vec3(1.),vec3(1.47,.85,.39),metal)*1.03;
  }
  gl_FragColor=vec4(result,reveal);
}`


export function createPrecision(scene,compact=false,redraw=()=>{}){
  const blank=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);
  blank.needsUpdate=true;
  const u={clothMap:{value:blank},faceMap:{value:blank},linerMap:{value:blank},
    ready:{value:new T.Vector3()},metal:{value:0},reveal:{value:1}};
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,side:T.DoubleSide,transparent:true,forceSinglePass:true});
  const group=new T.Mesh(new T.BufferGeometry(),material);
  scene.add(group);group.visible=false;
  const loader=new T.TextureLoader();
  const maps=['clothMap','faceMap','linerMap'],urls=[];
  function attach(index,url){
    if(urls[index]===url)return;
    const uniform=u[maps[index]];
    if(uniform.value!==blank)uniform.value.dispose();
    uniform.value=blank;urls[index]=url;u.ready.value.setComponent(index,0);
    loader.load(url,tex=>{
      if(urls[index]!==url){tex.dispose();return;}
      tex.flipY=false;tex.anisotropy=compact?4:8;
      tex.needsUpdate=true;uniform.value=tex;u.ready.value.setComponent(index,1);redraw();
    },undefined,()=>{if(urls[index]===url)urls[index]=null;});
  }
  let current=null;
  function fit(item,edition,frame,angle,unit){
    const p=kit(item.ins.id);
    if(p!==current){
      group.geometry.dispose();
      group.geometry=assembly(p);
      current=p;
    }
    attach(0,p.linen);attach(1,caseFile(item.ins,edition));attach(2,p.lining);
    u.metal.value=edition===2?1:0;
    const placement=projection(frame,p,angle);
    const {x,y,tilt}=placement;
    group.scale.setScalar(placement.unit*unit);
    group.position.set((x-frame.vw/2)*unit,(frame.vh/2-y)*unit,0);
    group.rotation.set(-tilt,0,angle,'XYZ');
    const pivot=item.bounds.centre.clone();
    const scale=2*group.scale.x/item.bounds.len;
    const quat=group.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),p.roll));
    const c=new T.Vector3(0,p.rear,p.toolZ).multiplyScalar(group.scale.x).applyQuaternion(group.quaternion).add(group.position);
    const pos=c.clone().sub(pivot.clone().multiplyScalar(scale).applyQuaternion(quat));
    return {pos,scale,quat,pivot,c};
  }
  return {group,fit};
}

