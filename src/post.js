// Final image for every view (hero and instruments). Scenes are rendered scene-linear into one HDR target,
// exactly as the instrument row is rendered into the monitor, then finished here:
//   macro depth of field · zoom blur during push-ins · directional edge resolve · bloom on steel highlights
//   (background excluded through alpha) · tone mapping · vignette · film grain.
// Every term is the same on both sides of the display hand-off, so the seam stays invisible.
import * as THREE from 'three';
import {detailLight} from './silk.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const BRIGHT = /* glsl */`
uniform sampler2D tColor; uniform float uThreshold; uniform float uExposure; varying vec2 vUv;
void main() {
  vec2 d=.63/vec2(textureSize(tColor,0));
  vec4 c=.25*(texture2D(tColor,vUv+d)+texture2D(tColor,vUv-d)
            +texture2D(tColor,vUv+vec2(d.x,-d.y))+texture2D(tColor,vUv+vec2(-d.x,d.y)));
  float l = max(c.r, max(c.g, c.b)) * uExposure;
  float k = smoothstep(uThreshold, uThreshold * 2.2, l);
  gl_FragColor = vec4(min(vec3(5.0),c.rgb) * k * smoothstep(.83,1.,c.a), 1.0);   // alpha 0 = silk background: never blooms
}`;

// Bilinear taps integrate the entire footprint before the separable blur.
// Single-sample decimation made bright knurling flicker near the edge.
const PREFILTER = /* glsl */`
uniform sampler2D tColor;uniform vec2 stepUV;varying vec2 vUv;
void main(){
  vec3 c=vec3(0.);
  for(int j=0;j<SIDE;++j)for(int i=0;i<SIDE;++i){
    vec2 off=(vec2(float(i),float(j))+.5)/float(SIDE)-.5;
    c+=min(vec3(5.),texture2D(tColor,vUv+off*stepUV).rgb);
  }
  gl_FragColor=vec4(c/float(SIDE*SIDE),1.);
}`;

const BLUR = /* glsl */`
uniform sampler2D tColor; uniform vec2 uDir; varying vec2 vUv;
void main() {
  vec3 s = texture2D(tColor, vUv).rgb * 0.2270270270;
  s += texture2D(tColor, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
  s += texture2D(tColor, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
  s += texture2D(tColor, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
  s += texture2D(tColor, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(s, 1.0);
}`;

const FINAL = /* glsl */`
#include <packing>
uniform sampler2D tColor, tDepth, tBloom, tSoft;
uniform vec4 uSoft;
${detailLight}
uniform vec2 uTop,uSwap;
uniform float uCutout;
uniform vec2 uTexel, uRes;
uniform vec4 uRow;
uniform float uNear, uFar, uFocus, uK, uMaxR, uDof;
uniform float uZoom, uBloom, uVignette, uGrain, uTime;
varying vec2 vUv;

float viewDist(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).r, uNear, uFar); }
float coc(vec2 uv) { float z = viewDist(uv); return clamp(abs(z - uFocus) / max(z, 1e-3) * uK, 0.0, 1.0) * uMaxR; }
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

// Edge-directed reconstruction in linear premultiplied colour. Alpha is
// filtered with the same weights, including subpixel chrome and hoses.
float contrastMD(vec4 c) {
  float lum=max(0.,dot(c.rgb,vec3(.261,.65,.089)));
  return sqrt(lum/(lum+.37))+.19*c.a;
}
vec4 resolveMD(vec2 uv) {
  vec4 mid=texture2D(tColor,uv);
  vec2 stepv=uTexel*.68;
  vec4 aNW=texture2D(tColor,uv+vec2(-stepv.x, stepv.y));
  vec4 aNE=texture2D(tColor,uv+stepv);
  vec4 aSW=texture2D(tColor,uv-stepv);
  vec4 aSE=texture2D(tColor,uv+vec2(stepv.x,-stepv.y));
  float nw=contrastMD(aNW),ne=contrastMD(aNE),sw=contrastMD(aSW),se=contrastMD(aSE);
  float cm=contrastMD(mid);
  float low=min(cm,min(min(nw,ne),min(sw,se)));
  float hi=max(cm,max(max(nw,ne),max(sw,se)));
  float contrast=hi-low;
  if(contrast<max(.037,hi*.088))return mid;
  // UV coordinates have a bottom-left origin. Rotate the luma gradient
  // by a quarter turn so the taps follow a diagonal in either direction.
  vec2 along=vec2(nw+ne-sw-se,nw+sw-ne-se);
  float tangent=length(along);
  along*=uTexel/(tangent+.022);
  vec4 a=.5*(texture2D(tColor,uv-.54*along)+texture2D(tColor,uv+.54*along));
  vec4 b=.5*a+.25*(texture2D(tColor,uv-1.42*along)+texture2D(tColor,uv+1.42*along));
  float border=contrastMD(b);
  vec4 result=(border<low||border>hi)?a:b;
  float blend=smoothstep(.04,.44,contrast)*smoothstep(.0,.32,tangent);
  // No blur across letterforms, diamond knurling or the moving focal axis.
  vec4 filtered=mix(mid,result,(uCutout>.5?.84:.58)*blend);
  if(uCutout>.5){
    // Isolated highlights and seams have little directional information.
    // Share their coverage with the existing four corner samples.
    float subpixel=abs(cm-.25*(nw+ne+sw+se))/max(contrast,.05);
    float amount=.09+.39*smoothstep(.22,.91,subpixel);
    filtered=mix(filtered,.25*(aNW+aNE+aSW+aSE),amount*smoothstep(.053,.21,contrast));
  }
  return filtered;
}
void main() {
  vec2 uv = vUv;
  vec3 col;
  float coverage=1.;
  if (uZoom > 0.0005) {
    // push-in: radial blur toward the centre of the frame
    vec2 dir = uv - 0.5; vec3 acc = vec3(0.0);
    for (int i = 0; i < 12; i++) acc += texture2D(tColor, uv - dir * uZoom * (float(i) / 11.0)).rgb;
    col = acc / 12.0;
  } else if (uRow.w > .001) {
    // Match the focus plane to the shaft, so the tip and heel remain sharp.
    float distanceToAxis = abs(uv.x - .5 + (uv.y - uRow.x) * uRow.y);
    float radius = uRow.w * smoothstep(.47, 1.91, distanceToAxis / uRow.z);
    col = resolveMD(uv).rgb;
    if(radius > .24){
      vec2 d = radius * uTexel;
      vec2 a = d*vec2(.78,.32), b=d*vec2(-.32,.78);
      col = col * .2 + .2*(texture2D(tColor, uv+a).rgb + texture2D(tColor, uv-a).rgb
                          +texture2D(tColor, uv+b).rgb + texture2D(tColor, uv-b).rgb);
      #ifndef COMPACT
        vec2 e=d*vec2(1.34,-.56), f=d*vec2(.56,1.34);
        col=col*.64+.09*(texture2D(tColor, uv+e).rgb + texture2D(tColor, uv-e).rgb
                        +texture2D(tColor, uv+f).rgb + texture2D(tColor, uv-f).rgb);
      #endif
    }
  } else if (uCutout>.5 && uDof>.001) {
    // Keep RGB and matte in premultiplied space through a short focus pull.
    // The tight centre prevents thin silver edges from disappearing.
    vec4 focal=resolveMD(uv);
    float radius=uDof*coc(uv);
    if(radius>.44){
      vec4 total=focal*2.;
      float sum=2.;
      for(int i=0;i<TAPS;i++){
        float f=float(i)+.5;
        float r=radius*sqrt(f/float(TAPS));
        float a=f*2.39996323;
        vec2 st=uv+vec2(cos(a),sin(a))*r*uTexel;
        float w=smoothstep(r-1.25,r+.45,uDof*coc(st));
        total+=w*texture2D(tColor,st);
        sum+=w;
      }
      focal=mix(focal,total/sum,smoothstep(.44,1.15,radius));
    }
    col=focal.rgb;coverage=focal.a;
  } else if (uDof > 0.001) {
    col = resolveMD(uv).rgb;
    float c0 = coc(uv) * uDof;
    if (c0 > 0.6) {
      vec3 acc = col; float wsum = 1.0;
      for (int i = 0; i < TAPS; i++) {
        float fi = float(i) + 0.5;
        float r = c0 * sqrt(fi / float(TAPS));
        float a = fi * 2.39996323;
        vec2 suv = uv + vec2(cos(a), sin(a)) * r * uTexel;
        float cs = coc(suv) * uDof;
        float w = smoothstep(r - 1.5, r + 0.5, max(cs, c0 * 0.35 * step(r, cs + 1.0)));
        acc += texture2D(tColor, suv).rgb * w; wsum += w;
      }
      col = acc / wsum;
    }
  } else {
    vec4 resolved=resolveMD(uv);
    col=resolved.rgb;
    if(uCutout>.5)coverage=resolved.a;
  }
  // Recover colour only after resolving the coverage of the silhouette.
  if(uCutout>.5)col/=max(.001,coverage);
  // The secondary image is blurred in linear space at reduced resolution.
  // A reciprocal blend between sharp and defocused scene samples preserves colour.
  float edge=uSoft.x*smoothstep(uRes.x<uRes.y?.61:.48,1.,abs(uv.x*2.-1.));
  float fall=clamp((uSoft.z-uv.y)/max(uSoft.w,.0001),0.,1.);
  float upper=clamp((uv.y-uTop.x)/max(.0001,uTop.y),0.,1.);
  fall=max(upper,fall);
  float join=uSoft.y*smoothstep(.0,1.,fall);
  float veil=max(edge,join);
  if(veil>.0001){
    vec3 wide=texture2D(tSoft,uv).rgb;
    col=mix(col,wide,veil);
  }
  col += texture2D(tBloom, uv).rgb * uBloom*(1.-veil);
  if(uSwap.x<.99999){
    vec2 p=(uv-.5)*vec2(max(.71,uRes.x/uRes.y),1.);
    col=mix(detailLight(p,uSwap.y),col,uSwap.x*uSwap.x);
  }
  #ifdef TONE_MAPPING
    col = toneMapping(col);
  #endif
  vec3 outc = sRGBTransferOETF(vec4(clamp(col, 0.0, 1.0), 1.0)).rgb;
  vec2 q = (uv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  outc *= 1.0 - uVignette * smoothstep(0.45, 1.25, length(q));
  // Compose the edge falloff before quantisation. Keep the same shading
  // on the monitor and on the full-frame collection, with no 8-bit scrim.
  float sideMask=smoothstep(uRes.x<uRes.y?.62:.49,1.03,abs(uv.x*2.-1.));
  float floorMask=1.-smoothstep(-.032,.255,uv.y);
  float veilStrength=uSoft.x*(1.-(1.-.6*sideMask)*(1.-.54*floorMask));
  outc=mix(outc,vec3(.017,.024,.031),veilStrength);
  vec2 px=floor(gl_FragCoord.xy);
  float noise=hash(px)+hash(px.yx+vec2(57.,101.))-1.;
  // Stationary grain. Never animate a new random pattern at idle.
  outc+=noise*uGrain*mix(1.63,.65,smoothstep(.19,.62,outc.g));
  gl_FragColor = vec4(clamp(outc,0.,1.)*coverage,coverage);
}`;

export function createPost(renderer, type, { taps = 24, mobile = false } = {}) {
  let target = null, bright = null, blurA = null, blurB = null;
  const size = new THREE.Vector2();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  quadScene.add(quad);
  const mk = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const brightMat = mk(BRIGHT, { tColor: { value: null }, uThreshold: { value: 3 }, uExposure: { value: 1 } });
  const prefilter=mk(PREFILTER,{tColor:{value:null},stepUV:{value:new THREE.Vector2()}},{defines:{SIDE:mobile?3:2}});
  const blurMat = mk(BLUR, { tColor: { value: null }, uDir: { value: new THREE.Vector2() } });
  const finalMat = mk(FINAL, {
    tColor: { value: null }, tDepth: { value: null }, tBloom: { value: null }, tSoft:{value:null}, uCutout:{value:0}, uTop:{value:new THREE.Vector2(1,1)},uSwap:{value:new THREE.Vector2(1,0)},uSoft:{value:new THREE.Vector4()},
    uRow: { value: new THREE.Vector4(0,0,1,0) }, uTexel: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() },
    uNear: { value: 0.1 }, uFar: { value: 60 }, uFocus: { value: 6 }, uK: { value: 4 }, uMaxR: { value: 10 }, uDof: { value: 0 },
    uZoom: { value: 0 }, uBloom: { value: 0.55 }, uVignette: { value: 0.058 }, uGrain: { value: 0.0048 }, uTime: { value: 0 }
  }, { defines: mobile ? { TAPS: taps, COMPACT: 1 } : { TAPS: taps }, toneMapped: true });

  function pass(material, out) { quad.material = material; renderer.setRenderTarget(out); renderer.render(quadScene, cam); }
  function ensure() {
    renderer.getDrawingBufferSize(size);
    if (target && target.width === size.x && target.height === size.y) return;
    [target, bright, blurA, blurB].forEach(t => t?.dispose());
    const depthTexture = new THREE.DepthTexture(size.x, size.y);
    depthTexture.type = THREE.UnsignedIntType;
    target = new THREE.WebGLRenderTarget(size.x, size.y, { type, samples: mobile ? 2 : 4, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: true, depthTexture });
    const q = mobile ? 6 : 4;
    const bw = Math.max(1, Math.round(size.x / q)), bh = Math.max(1, Math.round(size.y / q));
    const opt = { type, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false };
    bright = new THREE.WebGLRenderTarget(bw, bh, opt);
    blurA = new THREE.WebGLRenderTarget(bw, bh, opt);
    blurB = new THREE.WebGLRenderTarget(bw, bh, opt);
    const u = finalMat.uniforms;
    u.tColor.value = target.texture; u.tDepth.value = depthTexture; u.tBloom.value = blurB.texture; u.tSoft.value=bright.texture;
    prefilter.uniforms.tColor.value=target.texture;
    prefilter.uniforms.stepUV.value.set(1/bw,1/bh);
    u.uTexel.value.set(1 / size.x, 1 / size.y); u.uRes.value.copy(size);
    brightMat.uniforms.tColor.value = target.texture;
  }

  return {
    get target() { ensure(); return target; },
    settings: finalMat.uniforms,
    render(scene, camera, { dof = 0, focus = 6, maxR = 10, zoom = 0, threshold = 3, time = 0, bloom = 0.55 } = {}) {
      ensure();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      // bloom: bright pass at a quarter resolution, two separable blurs of growing radius
      brightMat.uniforms.uThreshold.value = threshold;
      brightMat.uniforms.uExposure.value = renderer.toneMappingExposure;
      pass(brightMat, bright);
      const bu = blurMat.uniforms;
      bu.tColor.value = bright.texture; bu.uDir.value.set(1 / bright.width, 0); pass(blurMat, blurA);
      bu.tColor.value = blurA.texture; bu.uDir.value.set(0, 1 / bright.height); pass(blurMat, blurB);
      bu.tColor.value = blurB.texture; bu.uDir.value.set(2.5 / bright.width, 0); if(!mobile) pass(blurMat, blurA);
      bu.tColor.value = blurA.texture; bu.uDir.value.set(0, 2.5 / bright.height); if(!mobile) pass(blurMat, blurB);
      const u = finalMat.uniforms;
      if(u.uSoft.value.x>0||u.uSoft.value.y>0){
        // Reuse two targets after bloom. No additional full-size buffer.
        pass(prefilter,bright);
        const step=u.uSoft.value.x>0?(mobile?1.12:1.55):
          Math.min(1.38,Math.max(.43,bright.height*.0041));
        bu.tColor.value=bright.texture;bu.uDir.value.set(step/bright.width,0);pass(blurMat,blurA);
        bu.tColor.value=blurA.texture;bu.uDir.value.set(0,step/bright.height);pass(blurMat,bright);
      }
      u.uNear.value = camera.near; u.uFar.value = camera.far;
      u.uFocus.value = focus; u.uDof.value = dof; u.uMaxR.value = maxR; u.uZoom.value = zoom;
      u.uTime.value = time; u.uBloom.value = bloom;
      pass(finalMat, null);
    }
  };
}
