var k=["silver","black","elite"],U={coricama:[.262,-.238,.238],"mouth-mirror":[.394,.35,.956],"metz-scissors":[.28,.28,1],"sickle-probe":[.325,.184,.859],"dental-tweezers":[.245,-.225,.53],"angled-probe":[.315,.172,.857],"curved-probe":[.32,.183,.863],"scaler-13-14":[.279,-.221,.221],"composite-scalpel":[.367,.207,.84],scalpel:[.4,.245,.845],"dissecting-scalpel":[.391,.391,1]},_=e=>e==="coricama"||e==="scaler-13-14",q={coricama:.544,"mouth-mirror":.565,"metz-scissors":.434,"sickle-probe":.56,"dental-tweezers":.516,"angled-probe":.575,"curved-probe":.57,"scaler-13-14":.452,"composite-scalpel":.612,scalpel:.558,"dissecting-scalpel":.49},N=`
  // Sample a linear, mipmapped coverage mask. Work on the metal itself,
  // before depth of field, optical effects and display conversion.
  float coverage=texture2D(map,clamp(vMapUv,.022,.978)).r;
  vec2 within=abs(vMapUv-.5);
  float windowMD=(1.-smoothstep(.427,.468,within.x))*(1.-smoothstep(.251,.312,within.y));
  float etch=clamp((1.-sqrt(max(.0,coverage)))*1.26,0.,1.)*FACING_MD*windowMD;
  float axis=AXIAL_MD;
  float edgeWidth=max(.00065,fwidth(axis)*.61);
  float tip=1.-smoothstep(uBands.x-edgeWidth,uBands.x+edgeWidth,axis);
  float barrel=smoothstep(uBands.y-edgeWidth,uBands.y+edgeWidth,axis)
             *(1.-smoothstep(uBands.z-edgeWidth,uBands.z+edgeWidth,axis));
  float tail=uBands.w*smoothstep(-uBands.x-edgeWidth,-uBands.x+edgeWidth,axis);
  float gold=max(max(tip,barrel),tail);
  float lamp=dot(outgoingLight,vec3(.24,.68,.08));
  float fres=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
  float shadow=clamp(lamp*3.,0.,1.);
  // A polished black hard coating. Restrained broad reflections and
  // brighter glancing returns preserve the grooves and silhouette.
  vec3 blackMetal=vec3(.74,.82,.92)*(.006+lamp*.046+.004*shadow+fres*.153)
                 +vec3(.87,.91,.965)*.17*pow(max(0.,lamp-.48),1.26);
  // Thin champagne and white specular glints on the gold alloy.
  vec3 yellowMetal=vec3(1.56,.86,.297)*(lamp*.96+.017)
           +vec3(.46,.31,.16)*fres+vec3(.05,.18,.27)*max(0.,lamp-.8);
  float seat=min(abs(axis-uBands.x),min(abs(axis-uBands.y),abs(axis-uBands.z)));
  if(uBands.w>.5)seat=min(seat,abs(axis+uBands.x));
  float joinery=1.-smoothstep(.0008,.0032+edgeWidth,seat);
  vec3 platedLight=mix(outgoingLight,yellowMetal,gold*uCoat.y);
  platedLight*=1.-uCoat.y*joinery*.30;
  platedLight=mix(platedLight,blackMetal,uCoat.x);
  // Low relief. Inverted, bright etching on the dark coating.
  float luminosity=dot(platedLight,vec3(.27,.65,.08));
  vec3 silverInk=vec3(.91,.97,1.)*(1.38+.12*min(lamp,2.4));
  vec3 carbonInk=vec3(.0048,.0064,.0084)+.021*min(platedLight,vec3(.65));
  // A soft key on the handle keeps the etch legible. Switch the entire
  // inscription as a unit so lettering does not break over a reflection.
  float field=1.-smoothstep(.39,.72,length((vMapUv-.5)*vec2(.89,.73)));
  platedLight+=vec3(.87,.93,1.)*max(0.,.109-luminosity)*field*(1.-uCoat.x)*FACING_MD;
  float invert=uCoat.x;
  vec3 ink=mix(carbonInk,silverInk,invert);
  float lip=(dFdy(etch)-dFdx(etch)*.34);
  outgoingLight=max(mix(platedLight,ink,etch)+vec3(.08,.084,.085)*lip*.32,vec3(0.));
`;function X(e,t=0){return t===1||t===2?e.replace(/^assets\//,"assets/"+k[t]+"/"):e}function E(e,t=0){return e.case+(k[t]||k[0])+".webp"}var G={coricama:[.306,.49,.043],"mouth-mirror":[.392,.02,.069],"metz-scissors":[.648,.08,.066],"sickle-probe":[.306,.115,.039],"dental-tweezers":[.34,-.64,.091],"angled-probe":[.306,.115,.037],"curved-probe":[.306,.115,.037],"scaler-13-14":[.33,.49,.056],"composite-scalpel":[.324,.115,.027],scalpel:[.306,.115,.037],"dissecting-scalpel":[.306,.115,.037]},T=35,L=new Map;function V(e){if(L.has(e))return L.get(e);let[t,c,s]=G[e],r=2.91,n=2.195,h=.207+Math.max(0,s-.044)*1.48,l=(t>.5?50:53)*Math.PI/180,d=.052,i=.126,p=2*(t+i)+h+t*Math.cos(l)+d,g=-p/2+i+t/2,m=g+t+h,M=m+t/2,f=Math.max(.069,s+.028),u=Math.max(s+.01,f-.007),w=Math.max(.043,s+.016),x={id:e,w:r,d:p,b:t,L:n,roll:c,front:g,rear:m,hinge:M,a:l,z:f,toolZ:u,cover:w,linen:"assets/precision/linen-"+Math.round(t*1e3)+".webp",lining:"assets/precision/lining-"+Math.round(t*1e3)+".webp"};return L.set(e,x),x}var D=new WeakMap;function S(e,t,c){let s=D.get(e);s||D.set(e,s=new Map);let r=t.id+(c?"-flat":"");if(s.has(r))return s.get(r);let n=e.subject,h=(e.portrait?47:e.short?59:56)*Math.PI/180,l=Math.sin(h),d=Math.cos(h),i=c?1/0:e.vh/(2*Math.tan(11*Math.PI/180)),p=n.x+n.w*.5,g=n.y+n.h*.5,m=p-e.vw/2,M=e.vh/2-g,f=[],u=(o,a,v,b)=>f.push([Math.hypot(o-v,Math.abs(a)-v)+v,b]);for(let o of[-.053,.06])u(t.w/2,t.d/2,.154,o);for(let o of[t.front,t.rear])for(let a of[0,t.z+(o===t.front?t.cover+.002:.025)])u(t.L/2,Math.abs(o)+t.b/2,.053,a);for(let o of[0,t.b])for(let a of[-.002,t.cover])u(t.L/2,t.hinge+.002+o*Math.cos(t.a)+a*Math.sin(t.a),0,t.z+o*Math.sin(t.a)-a*Math.cos(t.a));function w(o,a,v){let b=0,F=Math.hypot(o,a);for(let[j,P]of f)b=Math.max(b,j*F+v*P);return b}let x=(o,a)=>w(0,o*d-a/i*l,o*l+a/i*d),z=(o,a)=>w(o,-a/i*l,a/i*d),B=x(1,n.h/2+M),I=x(-1,n.h/2-M),W=z(1,n.w/2+m),C=z(-1,n.w/2-m),y=Math.min(n.h/(B+I),n.w/(W+C))*.979,A={x:p+(C-W)*y*.5,y:g+(B-I)*y*.5,unit:y,tilt:h,a:d,b:l,focal:i};return s.set(r,A),A}function Y(e,t,c,s=!1){return{...S(e,t,s),c:Math.cos(c),s:Math.sin(c),angle:c}}export{k as a,U as b,_ as c,q as d,N as e,X as f,E as g,T as h,V as i,Y as j};
