import{c as M,d as T,e as v,f as d,g as f}from"./chunk-HFV3FEDH.js";var b=["silver","black","elite"],I={coricama:[.262,-.238,.238],"mouth-mirror":[.394,.35,.956],"metz-scissors":[.28,.28,1],"sickle-probe":[.325,.184,.859],"dental-tweezers":[.245,-.225,.53],"angled-probe":[.315,.172,.857],"curved-probe":[.32,.183,.863],"scaler-13-14":[.279,-.221,.221],"composite-scalpel":[.367,.207,.84],scalpel:[.4,.245,.845],"dissecting-scalpel":[.391,.391,1]},O=e=>e==="coricama"||e==="scaler-13-14",R={coricama:.544,"mouth-mirror":.565,"metz-scissors":.434,"sickle-probe":.56,"dental-tweezers":.516,"angled-probe":.575,"curved-probe":.57,"scaler-13-14":.452,"composite-scalpel":.612,scalpel:.558,"dissecting-scalpel":.49},P=`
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
`;function U(e,t=0){return t===1||t===2?e.replace(/^assets\//,"assets/"+b[t]+"/"):e}function _(e,t=0){return e.case+(b[t]||b[0])+".webp"}function B(e,t){return Array.from({length:e},(a,n)=>(t+(n%2?1:-1)*Math.ceil(n/2)+e)%e)}var L=(e,t)=>t?e.replace(/^assets\/(models|light)\/(.+)\.(webp|glb)$/,"assets/mobile/$1/$2.$3"):e;async function A(e){if(!e.ok)throw Error("Asset "+e.status);if(e.body&&typeof DecompressionStream=="function")return new Response(e.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();let{gunzipSync:t}=await import("./fflate.module-2NQOAA2L.js"),a=t(new Uint8Array(await e.arrayBuffer()));return a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)}var W="assets/env/studio-softbox.rgbe",z="assets/models/station.glb";function q(e,t,a=0,n=fetch){let o=new Map,r=new AbortController,i=e.instruments,c=B(i.length,a),l=c.map(s=>i[s].model),m=t?2:3,p=0,h=!1;function y(){for(;!h&&p<m&&l.length;){let s=l.shift();p++,u(s,"low").then(k,k)}}function k(){p--,y()}function u(s,x){if(o.has(s))return o.get(s);let g=L(s,t)+".bin",w=n(g,{priority:x,signal:r.signal}).then(A);return w.catch(()=>{}),o.set(s,w),w}return u(W,"auto"),u(z,"low"),y(),{order:c,async take(s){if(h)throw Error("Renderer closed");if(!o.has(s)){let g=l.indexOf(s);g!==-1&&l.splice(g,1),u(s,"low")}let x=await o.get(s);return o.delete(s),x},cancel(){h=!0,r.abort(),l.length=0,o.clear()}}}function E(){if(!(typeof requestAnimationFrame!="function"||typeof document>"u"||document.hidden))return new Promise(e=>requestAnimationFrame(()=>setTimeout(e,0)))}var j=e=>e*e*e*(10+e*(-15+6*e)),C=(e,t,a)=>t+T(e-t,a),V=()=>({mode:"hero",p:0,pTarget:0,elapsed:0,speed:.34,row:0,rowTarget:0,presence:1,k:0,spin:0,spinTarget:0,dragging:!1,tr:null,id:0,travel:null,glide:null});function X(e,t,a,n){e.mode="hero",e.pTarget=t,e.tr=null,e.presence=1,e.travel={from:e.p,to:t,duration:a,now:n}}function D(e,t,a,n){e.rowTarget=Math.round(t),e.glide={from:e.row,to:e.rowTarget,ms:a,now:n}}function F(e,t,a,n,o,r=!1,i=!1){let c=a!==null,l=c&&e.mode==="product"&&e.tr.i!==t,m=e.mode==="product"?e.tr?.i:null;e.mode=c?"product":"carousel",e.k=a??0,e.p=e.pTarget=1,e.travel=null,e.spinTarget=0,e.tr={id:++e.id,i:t,to:c?{kind:"sec",k:a}:{kind:"row"},now:o,t:0,from:m,switching:l,advance:i,fromPresence:e.presence,ms:r?0:l?760:c?m===null?1070:910:i?1080:860};let p=C(t,e.row,n);D(e,p+(i?1:0),r?0:i?680:480,o+(i&&!r?340:0))}function H(e,t,a,n,o){if(e.mode!=="product")return;let r=e.k+t;F(e,e.tr.i,r<0||r>2?null:r,a,n,o,r>2)}function J(e,t,a,n){if(e.mode==="hero"){if(e.travel){let o=e.travel,r=o.duration?d((t-o.now)/o.duration,0,1):1;e.p=f(o.from,o.to,r*r*(3-2*r)),r===1&&(e.travel=null)}else e.p+=(e.pTarget-e.p)*(n?1:1-Math.exp(-a/.092)),Math.abs(e.p-e.pTarget)<8e-4&&(e.p=e.pTarget);e.p>=.999&&e.pTarget===1&&(e.p=1,e.travel=null,e.mode="carousel")}if(e.glide&&!e.dragging){let o=e.glide,r=n||!o.ms?1:d((t-o.now)/o.ms,0,1);e.row=f(o.from,o.to,r<1?1-Math.pow(1-r,3)*(1+2.6*r):1),r===1&&(e.row=o.to,e.glide=null)}if(e.tr&&e.tr.t<1){let o=e.tr;o.t=o.ms?d((t-o.now)/o.ms,0,1):1,e.presence=f(o.fromPresence,e.mode==="product"?0:1,v(.04,.77,o.t))}e.spin+=(e.spinTarget-e.spin)*(n?1:1-Math.exp(-a/.115)),Math.abs(e.spin-e.spinTarget)<1e-4&&(e.spin=e.spinTarget)}function K(e,t,a=!1,n=!1){if(a)return;if(e.elapsed+=t,e.mode==="product"||n||e.dragging||e.glide||e.tr?.t<1){e.speed=0;return}let o=f(.34,.214,v(.05,.97,e.p)),r=Math.exp(-t/.29),i=o*t+(e.speed-o)*.29*(1-r);e.speed=o+(e.speed-o)*r,e.row+=i,e.rowTarget=e.row}function Q(e,t,a,n){return Math.round(e+d(t*140/a,-Math.min(n/2,2.55),Math.min(n/2,2.55)))}var Y=(e,t)=>M(Math.round(e.row),t);export{b as a,I as b,O as c,R as d,P as e,U as f,_ as g,L as h,W as i,z as j,q as k,E as l,j as m,C as n,V as o,X as p,D as q,F as r,H as s,J as t,K as u,Q as v,Y as w};
