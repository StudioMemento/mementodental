var W=["silver","black","elite"],N={coricama:[.262,-.238,.238],"mouth-mirror":[.394,.35,.956],"metz-scissors":[.28,.28,1],"sickle-probe":[.325,.184,.859],"dental-tweezers":[.245,-.225,.53],"angled-probe":[.315,.172,.857],"curved-probe":[.32,.183,.863],"scaler-13-14":[.279,-.221,.221],"composite-scalpel":[.367,.207,.84],scalpel:[.4,.245,.845],"dissecting-scalpel":[.391,.391,1]},X=e=>e==="coricama"||e==="scaler-13-14",E={coricama:.544,"mouth-mirror":.565,"metz-scissors":.434,"sickle-probe":.56,"dental-tweezers":.516,"angled-probe":.575,"curved-probe":.57,"scaler-13-14":.452,"composite-scalpel":.612,scalpel:.558,"dissecting-scalpel":.49},R=`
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
`;function T(e,t=0){return t===1||t===2?e.replace(/^assets\//,"assets/"+W[t]+"/"):e}function V(e,t=0){return e.case+(W[t]||W[0])+".webp"}var q={coricama:[.306,.49,.043],"mouth-mirror":[.392,.02,.069],"metz-scissors":[.648,.08,.066],"sickle-probe":[.306,.115,.039],"dental-tweezers":[.34,-.64,.091],"angled-probe":[.306,.115,.037],"curved-probe":[.306,.115,.037],"scaler-13-14":[.33,.49,.056],"composite-scalpel":[.324,.115,.027],scalpel:[.306,.115,.037],"dissecting-scalpel":[.306,.115,.037]},Z=35,z=new Map;function H(e){if(z.has(e))return z.get(e);let[t,m,r]=q[e],o=2.91,c=2.195,s=.207+Math.max(0,r-.044)*1.48,h=(t>.5?50:53)*Math.PI/180,d=.052,l=.126,i=2*(t+l)+s+t*Math.cos(h)+d,g=-i/2+l+t/2,x=g+t+s,M=x+t/2,v=Math.max(.069,r+.028),f=Math.max(r+.01,v-.007),b=Math.max(.043,r+.016),u={id:e,w:o,d:i,b:t,L:c,roll:m,front:g,rear:x,hinge:M,a:h,z:v,toolZ:f,cover:b,linen:"assets/precision/linen-"+Math.round(t*1e3)+".webp",lining:"assets/precision/lining-"+Math.round(t*1e3)+".webp"};return z.set(e,u),u}function J(e,t,m,r=!1){let o=e.subject,c=Math.cos(m),s=Math.sin(m),h=(49+17*s*s-4*(1-c))*Math.PI/180,d=Math.sin(h),l=Math.cos(h),i=r?1/0:e.vh/(2*Math.tan(11*Math.PI/180)),g=o.x+o.w*.5,x=o.y+o.h*.5,M=g-e.vw/2,v=e.vh/2-x,f=(n,a,p)=>{let B=Math.hypot(n*c+a*s,.034),j=Math.hypot(a*c-n*s,.034),I=.134,P=(t.w*.5-I)*B+(t.d*.5-I)*j+I*Math.hypot(n,a)+Math.max(p*.077,-p*.05),U=(a*c-n*s)*t.hinge+p*t.z,_=Math.max(0,(a*c-n*s)*Math.cos(t.a)+p*Math.sin(t.a))*t.b,S=t.L*.5*B+U+_+Math.max(0,((a*c-n*s)*Math.sin(t.a)-p*Math.cos(t.a))*t.cover),G=t.L*.5*B+(a*c-n*s)*t.front+t.b*.5*j+Math.max(0,p*(t.z+t.cover)),w=Math.max(P,S,G);return w+.024*Math.log(Math.exp((P-w)/.024)+Math.exp((S-w)/.024)+Math.exp((G-w)/.024))},b=(n,a)=>f(0,n*l-a/i*d,n*d+a/i*l),u=(n,a)=>f(n,-a/i*d,a/i*l),C=b(1,o.h/2+v),A=b(-1,o.h/2-v),D=u(1,o.w/2+M),F=u(-1,o.w/2-M),k=o.h/(C+A),y=o.w/(D+F),L=Math.min(k,y)*.966/(1+Math.pow(Math.min(k,y)/Math.max(k,y),14))**(1/14);return{x:g+(F-D)*L*.5,y:x+(C-A)*L*.5,unit:L,tilt:h,c,s,a:l,b:d,focal:i,angle:m}}export{W as a,N as b,X as c,E as d,R as e,T as f,V as g,Z as h,H as i,J as j};
