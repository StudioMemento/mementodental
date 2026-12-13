import{b as L,c as z,d as A,e as x,f as k,g as w}from"./chunk-HFV3FEDH.js";var M=["silver","black","elite"],X={coricama:[.262,-.238,.238],"mouth-mirror":[.394,.35,.956],"metz-scissors":[.28,.28,1],"sickle-probe":[.325,.184,.859],"dental-tweezers":[.245,-.225,.53],"angled-probe":[.315,.172,.857],"curved-probe":[.32,.183,.863],"scaler-13-14":[.279,-.221,.221],"composite-scalpel":[.367,.207,.84],scalpel:[.4,.245,.845],"dissecting-scalpel":[.391,.391,1]},N=e=>e==="coricama"||e==="scaler-13-14",Y={coricama:.544,"mouth-mirror":.565,"metz-scissors":.434,"sickle-probe":.56,"dental-tweezers":.516,"angled-probe":.575,"curved-probe":.57,"scaler-13-14":.452,"composite-scalpel":.612,scalpel:.558,"dissecting-scalpel":.49},H=`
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
`;function V(e,t=0){return t===1||t===2?e.replace(/^assets\//,"assets/"+M[t]+"/"):e}function Z(e,t=0){return e.case+(M[t]||M[0])+".webp"}function D(e,t){return Array.from({length:e},(n,a)=>(t+(a%2?1:-1)*Math.ceil(a/2)+e)%e)}var I=(e,t)=>t?e.replace(/^assets\/(models|light)\/(.+)\.(webp|glb)$/,"assets/mobile/$1/$2.$3"):e;async function P(e){if(!e.ok)throw Error("Asset "+e.status);if(e.body&&typeof DecompressionStream=="function")return new Response(e.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();let{gunzipSync:t}=await import("./fflate.module-2NQOAA2L.js"),n=t(new Uint8Array(await e.arrayBuffer()));return n.buffer.slice(n.byteOffset,n.byteOffset+n.byteLength)}var R="assets/env/studio-softbox.rgbe",O="assets/models/station.glb";function K(e,t,n=0,a=fetch){let o=new Map,r=new AbortController,s=e.instruments,l=D(s.length,n),c=l.map(i=>s[i].model),p=t?2:3,d=0,u=!1;function v(){for(;!u&&d<p&&c.length;){let i=c.shift();d++,g(i,"low").then(b,b)}}function b(){d--,v()}function g(i,h){if(o.has(i))return o.get(i);let f=I(i,t)+".bin",m=a(f,{priority:h,signal:r.signal}).then(P);return m.catch(()=>{}),o.set(i,m),m}return g(R,"auto"),g(O,"low"),v(),{order:l,async take(i){if(u)throw Error("Renderer closed");if(!o.has(i)){let f=c.indexOf(i);f!==-1&&c.splice(f,1),g(i,"low")}let h=await o.get(i);return o.delete(i),h},cancel(){u=!0,r.abort(),c.length=0,o.clear()}}}function Q(){if(!(typeof requestAnimationFrame!="function"||typeof document>"u"||document.hidden))return new Promise(e=>requestAnimationFrame(()=>setTimeout(e,0)))}var te=e=>e*e*e*(10+e*(-15+6*e)),q=(e,t,n)=>t+A(e-t,n),oe=()=>({mode:"hero",p:0,pTarget:0,elapsed:0,speed:.34,row:0,rowTarget:0,presence:1,k:0,spin:0,spinTarget:0,dragging:!1,tr:null,id:0,travel:null,glide:null});function ne(e,t,n,a){e.mode="hero",e.pTarget=t,e.tr=null,e.presence=1,e.travel={from:e.p,to:t,duration:n,now:a}}function U(e,t,n,a){e.rowTarget=Math.round(t),e.glide={from:e.row,to:e.rowTarget,ms:n,now:a}}function _(e,t,n,a,o,r=!1,s=!1){let l=n!==null,c=l&&e.mode==="product"&&e.tr.i!==t,p=e.mode==="product"?e.tr?.i:null;e.mode=l?"product":"carousel",e.k=n??0,e.p=e.pTarget=1,e.travel=null,e.spinTarget=0,e.tr={id:++e.id,i:t,to:l?{kind:"sec",k:n}:{kind:"row"},now:o,t:0,from:p,switching:c,advance:s,fromPresence:e.presence,ms:r?0:c?760:l?p===null?1070:910:s?1080:860};let d=q(t,e.row,a);U(e,d+(s?1:0),r?0:s?680:480,o+(s&&!r?340:0))}function re(e,t,n,a,o){if(e.mode!=="product")return;let r=e.k+t;_(e,e.tr.i,r<0||r>2?null:r,n,a,o,r>2)}function ae(e,t,n,a){if(e.mode==="hero"){if(e.travel){let o=e.travel,r=o.duration?k((t-o.now)/o.duration,0,1):1;e.p=w(o.from,o.to,r*r*(3-2*r)),r===1&&(e.travel=null)}else e.p+=(e.pTarget-e.p)*(a?1:1-Math.exp(-n/.092)),Math.abs(e.p-e.pTarget)<8e-4&&(e.p=e.pTarget);e.p>=.999&&e.pTarget===1&&(e.p=1,e.travel=null,e.mode="carousel")}if(e.glide&&!e.dragging){let o=e.glide,r=a||!o.ms?1:k((t-o.now)/o.ms,0,1);e.row=w(o.from,o.to,r<1?1-Math.pow(1-r,3)*(1+2.6*r):1),r===1&&(e.row=o.to,e.glide=null)}if(e.tr&&e.tr.t<1){let o=e.tr;o.t=o.ms?k((t-o.now)/o.ms,0,1):1,e.presence=w(o.fromPresence,e.mode==="product"?0:1,x(.04,.77,o.t))}e.spin+=(e.spinTarget-e.spin)*(a?1:1-Math.exp(-n/.115)),Math.abs(e.spin-e.spinTarget)<1e-4&&(e.spin=e.spinTarget)}function se(e,t,n=!1,a=!1){if(n)return;if(e.elapsed+=t,e.mode==="product"||a||e.dragging||e.glide||e.tr?.t<1){e.speed=0;return}let o=w(.34,.214,x(.05,.97,e.p)),r=Math.exp(-t/.29),s=o*t+(e.speed-o)*.29*(1-r);e.speed=o+(e.speed-o)*r,e.row+=s,e.rowTarget=e.row}function ie(e,t,n,a){return Math.round(e+k(t*140/n,-Math.min(a/2,2.55),Math.min(a/2,2.55)))}var le=(e,t)=>z(Math.round(e.row),t);var $=L(1344,1008,!0),W=3.06,T=Math.PI/180;function j(e){let t=k(e/W,0,1),n=1-x(-.072,1,t),a=16*t*t*(1-t)*(1-t),o=1-x(.04,.89,t),r=1+1.8*o*o,s=w(2*Math.tan(4*T)/$.H,1/3.43,n);return{yaw:65*T*n,pitch:T*(12*n-8*a),zoom:r,pull:o,distance:1/s,offsetY:.258*o+.097*a,offsetX:-.098*o,offsetZ:.154*o}}function E(e,t){let{zoom:n}=j(e),a=1+.49*(1-x(.055,.54,e/W));return w(a,n,x(.93,1.76,t))}function G([e,t,n,a,o,r,s,l],c,p){let d=n-o,u=a-r,v=s-o,b=l-r,g=e-n+o-s,i=t-a+r-l,h=d*b-u*v;if(Math.abs(h)<1e-5||c<=0||p<=0)return null;let f=(g*b-i*v)/h,m=(d*i-u*g)/h;return[(n*(1+f)-e)/c,(a*(1+f)-t)/c,0,f/c,(s*(1+m)-e)/p,(l*(1+m)-t)/p,0,m/p,0,0,1,0,e,t,0,1]}function de(e,t,n,a){let o=E(n/t.fps,a),r=t.w/2,s=t.h/2,l=e.k*o,c=y=>e.left+r*e.k+(y-r)*l,p=y=>e.top+s*e.k+(y-s)*l,[d,u,v,b,g]=t.frames[n],[i,h,f]=t.lights[n],m=v*l,B=b*l,F=t.quad[n].map((y,C)=>(y-(C%2?u:d))*l);return{z:o,gx:c(d),gy:p(u),gw:m,gh:B,angle:g,matrix:G(F,m,B),bulb:[c(i),p(h),f]}}export{M as a,X as b,N as c,Y as d,H as e,V as f,Z as g,I as h,R as i,O as j,K as k,Q as l,te as m,q as n,oe as o,ne as p,U as q,_ as r,re as s,ae as t,se as u,ie as v,le as w,$ as x,W as y,j as z,E as A,de as B};
