import {arrival, endTime, frameScale, gate} from './arrival.js';
import {prepareModels,variant,nextPaint,chair as chairAsset,studio as studioAsset} from './pack.js';
import {inlays,dualEnd,surfaceGLSL,gripSpan} from './finishes.js';
// WebGL view: workstation hero, the display crossing and the instrument row / detail views.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {shellLights,steelLights,tweezerLights,glassLights,satinLights} from './lighting.js';
import { createSilk, AGX_LOOK } from './silk.js';
import { createPost } from './post.js';
import { ease } from './motion.js';

// AgX with a contrast look in the log domain, close to Blender's "AgX Medium High Contrast" used for the hero render.
(() => {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  const start = chunk.indexOf('vec3 AgXToneMapping( vec3 color ) {');
  const end = chunk.indexOf('vec3 NeutralToneMapping', start);
  let agx = chunk.slice(start, end).replace('vec3 AgXToneMapping( vec3 color ) {', 'vec3 CustomToneMapping( vec3 color ) {');
  agx = agx.replace('// v = agxLook(v, look);', `color = pow( max( color, vec3( 0.0 ) ), vec3( ${AGX_LOOK.power.toFixed(3)} ) );
	{ float lookLuma = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = lookLuma + ${AGX_LOOK.sat.toFixed(3)} * ( color - lookLuma ); }`);
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', agx);
})();
import { workstationContactShadow } from './materiali-three.mjs';
import { HERO, heroFrame, carouselSlot, carouselMetrics, wrapRel, smoothstep, clamp, lerp, detailFrame, hitSlots, wrap } from './layout.js';

const TONE = { kind: 'agx-mhc', exposure: Math.pow(2, -0.2) };
const CAR = { fov: 22, D: 7.6 };
const HERO_FOV = 8;           // near-orthographic, like the Blender camera
const FINAL_FOV = 34;
const OVERSCAN = 1.035;       // bezel pushed just outside the viewport at the hand-off
const ENV_ROT_Y = -0.55;

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = v3(), _v2 = v3(), _m = new THREE.Matrix4();

// ------------------------------------------------------------------ material patch
// Rest-pose lightmap on UV1 with cross-fade (instead of swapping the map, which recompiles):
// weight w drives lightMapIntensity = w · linearScale, and removes the same amount of image-based
// diffuse and of baked contact occlusion from the diffuse term, so the bake never doubles light or shadow.
function patchMaterial(mat, lightmap, linearScale, kind='shell',id=null) {
  if (!mat || !mat.isMeshStandardMaterial || mat.userData.md) return;
  const u = { uLM: { value: 0 }, uFade: { value: 0 }, uFadeColor: { value: new THREE.Color(1, 1, 1) } };
  u.uMacro={value:v3()};u.uStudio={value:0};u.uSweep={value:0};u.uUnveil={value:1};
  u.uMirrorX={value:0};u.uMirrorY={value:0};u.uMirrorScale={value:1};
  const plate=id&&kind!=='mirror';
  u.uCoat={value:new THREE.Vector2()};
  u.uBands={value:new THREE.Vector4()};
  u.uPlate={value:new THREE.Vector2()};
  if(plate){
    const [length,start,end]=inlays[id];
    u.uBands.value.set(-1+length,start,end,dualEnd(id)?1:0);
    u.uPlate.value.fromArray(mat.userData.studioRegistration);
    if(mat.map)mat.map.anisotropy=8;
  }
  mat.userData.md = { u, linearScale, kind };
  if(kind==='steel'){
    mat.roughness=clamp(mat.roughness*.57,.28,.52);
    // Keep machined teeth readable without boosting the old crease normals.
    if(mat.normalMap){
      mat.normalScale.multiplyScalar(id==='scaler-13-14'?.69:id==='coricama'?.76:.58);
      mat.normalMap.anisotropy=4;
    }
  }
  // The clipped label UV has no tangent outside the stamp. Let the actual
  // bevel determine the normal there and keep the etched relief in the mask.
  if(kind==='satin')mat.normalMap=null;
  if(kind==='shell')mat.roughness=Math.max(.19,mat.roughness*.8);
  const parts={upholstery:1,lamp:2,plinth:3,alloy:4,hose:5,tray:6,bezel:7};
  const lights=kind==='mirror'?glassLights:kind==='arms'?tweezerLights:kind==='steel'?steelLights:kind==='satin'?satinLights:
    '#define PART '+(parts[kind]||0)+'\n'+shellLights;
  if (lightmap) { mat.lightMap = lightmap; mat.lightMapIntensity = 0; }
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,u);
    if(plate){
      // The albedo slot holds PBR engraving coverage on the engraved face.
      // Keep reflectance independent of the engraving until the finishing pass.
      const formula=kind==='satin'?'(2.*vLightMapUv.x-1.)':'((vMapUv.x-.5)*uPlate.y+uPlate.x)';
      if(kind!=='satin'){
        shader.vertexShader='attribute float imprintSide; varying float vFacingMark;\n'+shader.vertexShader
          .replace('#include <begin_vertex>','#include <begin_vertex>\nvFacingMark=imprintSide;');
        shader.fragmentShader='varying float vFacingMark;\n'+shader.fragmentShader;
      }
      shader.fragmentShader='uniform vec2 uCoat,uPlate;uniform vec4 uBands;\n'+shader.fragmentShader
        .replace('#include <map_fragment>','')
        .replace('#include <opaque_fragment>',lights+'\n'+surfaceGLSL.replace('AXIAL_MD',formula).replaceAll('FACING_MD',kind==='satin'?'1.':'smoothstep(.05,.4,vFacingMark)')+'\n#include <opaque_fragment>');
    }
    shader.fragmentShader = 'uniform vec3 uMacro;uniform float uStudio, uSweep, uUnveil, uMirrorX, uMirrorY, uMirrorScale;\nuniform float uLM;\nuniform float uFade;\nuniform vec3 uFadeColor;\n' + shader.fragmentShader
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps
        .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += ( 1.0 - uLM ) * getIBLIrradiance( geometryNormal );'))
      .replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment
        .replace('reflectedLight.indirectDiffuse *= ambientOcclusion;', 'reflectedLight.indirectDiffuse *= mix( ambientOcclusion, 1.0, uLM );'))
      .replace('#include <opaque_fragment>',(plate?'':lights)+'\n#include <opaque_fragment>')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, uFadeColor, uFade );\n#include <tonemapping_fragment>');
  };
  mat.customProgramCacheKey = () => 'md-lm-'+kind+'-' + (lightmap ? 1 : 0);
  mat.needsUpdate = true;
}
function setLM(materials, w) {
  for (const m of materials) {
    const md = m.userData.md;
    if (!md) continue;
    md.u.uLM.value = m.lightMap ? w : 0;
    m.lightMapIntensity = m.lightMap ? w * md.linearScale : 0;
  }
}
function setFade(materials, f) { for (const m of materials) if (m.userData.md) m.userData.md.u.uFade.value = f; }
function collectMaterials(root) {
  const set = new Set();
  root.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => set.add(m)); });
  return [...set];
}

// ------------------------------------------------------------------ portal material for DisplayGlass
function portalMaterial(box) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tRT: { value: null },
      uBox: { value: new THREE.Vector4(box.min.x, box.min.y, box.max.x - box.min.x, box.max.y - box.min.y) },
      uSheen: { value: 1 },
      uLens: { value: 0 },
      uView: { value: new THREE.Vector2() },
      uDisplay: { value: 0 }, uArrival: { value: 1 }
    },
    vertexShader: /* glsl */`
      varying vec2 vLocal;
      void main() { vLocal = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tRT; uniform vec4 uBox; uniform float uSheen; uniform float uLens; uniform vec2 uView; uniform float uDisplay; uniform float uArrival;
      varying vec2 vLocal;
      void main() {
        vec2 ruv = (vLocal - uBox.xy) / uBox.zw;           // u: +x, v: +y (top) — GL texture order
        // the live row comes up on the display with a plain dissolve
        float reveal = smoothstep(0.0, 1.0, uDisplay);
        // Cover the projected pixel footprint in the live collection.
        // Its RGB channels share one position, also during the push-in.
        vec2 d=ruv-.5;
        vec2 v=.5+d*(1.-uLens*dot(d,d)*.33);
        vec2 du=dFdx(v),dv=dFdy(v);
        vec2 a=du*.324+dv*.15,b=dv*.324-du*.15;
        vec3 live=(texture2D(tRT,v+a,-.89).rgb+texture2D(tRT,v-a,-.89).rgb
                  +texture2D(tRT,v+b,-.89).rgb+texture2D(tRT,v-b,-.89).rgb)*.25;
        float amount=reveal;
        vec3 col=mix(vec3(.0019,.0027,.0038),live,amount);
        // A broad, oblique reflection is registered to the glass. It fades
        // until the last frame of the monitor matches the row one to one.
        float angle=.76*ruv.x+.46*ruv.y+.34*uView.x-.18*uView.y;
        float card=1.-smoothstep(.035,.38,abs(angle-.43));
        float glare=1.-smoothstep(.02,.21,abs(angle-.53));
        float edge=min(min(v.x,1.-v.x)*1.67,min(v.y,1.-v.y));
        float bezel=1.-smoothstep(0.,.045+max(fwidth(edge),.001),edge);
        float envelope=.33+.67*ruv.y;
        vec3 coat=vec3(.70,.854,1.)*(.012*card+.003*glare)*envelope;
        col=col*(1.-uSheen*(.12+.35*bezel))+(coat+vec3(.003,.004,.005)*bezel)*uSheen;
        // A softbox catches the inactive panel as the camera passes its edge.
        // Leave the actual tools free of glare once the display powers on.
        float plane=dot(ruv-.5,vec2(.78,-.31))+.58*uView.x-.23*uView.y+.20;
        float edgeLight=exp2(-9.2*plane*plane);
        float fillLight=exp2(-42.*pow(abs(plane-.147),2.));
        col+=uArrival*vec3(.69,.85,1.)*envelope*
             (.071*edgeLight+.038*fillLight+.011*bezel);
        gl_FragColor=vec4(col,1.);

      }`,
    toneMapped: false
  });
}

// ------------------------------------------------------------------ loaders
async function makeLoaders(compact,pack) {
  const gltf = new GLTFLoader();
  // Both tiers have exactly the original vertex and animation streams.
  const {MeshoptDecoder}=await import('three/examples/jsm/libs/meshopt_decoder.module.js');
  if(!MeshoptDecoder.supported)throw new Error('Mesh decoding unavailable');
  await MeshoptDecoder.ready;
  gltf.setMeshoptDecoder(MeshoptDecoder);
  const tex = new THREE.TextureLoader();
  async function loadGLTF(url) {
    return gltf.parseAsync(await pack.take(url),'');
  }
  const loadTex = url => new Promise((res, rej) => tex.load(variant(url,compact), res, undefined, rej));
  async function loadHDR(url) {
    const buf = await pack.take(url);
    const meta = new DataView(buf);
    const j = { width:meta.getUint32(0,true), height:meta.getUint32(4,true) };
    const px = new Uint8Array(buf,8);
    const n = j.width * j.height;
    const half = new Uint16Array(n * 4);
    const exponent=Float64Array.from({length:256},(_,e)=>e?2**(e-136):0);
    for (let i = 0; i < n; i++) {
      const e = px[i * 4 + 3];
      const f = exponent[e];
      half[i * 4] = THREE.DataUtils.toHalfFloat(px[i * 4] * f);
      half[i * 4 + 1] = THREE.DataUtils.toHalfFloat(px[i * 4 + 1] * f);
      half[i * 4 + 2] = THREE.DataUtils.toHalfFloat(px[i * 4 + 2] * f);
      half[i * 4 + 3] = 0x3C00;
    }
    const t = new THREE.DataTexture(half, j.width, j.height, THREE.RGBAFormat, THREE.HalfFloatType);
    t.colorSpace = THREE.LinearSRGBColorSpace;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.flipY = true; // rows are stored top-down, as RGBELoader expects
    t.needsUpdate = true;
    return t;
  }
  return { loadGLTF, loadTex, loadHDR };
}

// ------------------------------------------------------------------ view
export async function createGLView({ canvas, context, catalog, reduced, initial=0,pack,compact=matchMedia('(pointer: coarse)').matches, onInstrumentReady, onError }) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: true, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 unavailable');
  
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.toneMappingExposure = TONE.exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const halfOK = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  if(!halfOK)throw new Error('HDR rendering not available');
  const fadeLinear=.009;
  pack??=prepareModels(catalog,compact,initial);
  const { loadGLTF, loadTex, loadHDR } = await makeLoaders(compact,pack);
  const stationSource = loadGLTF(chairAsset);
  stationSource.catch(()=>{});
  const skySource=loadHDR(studioAsset);
  // scenes ----------------------------------------------------------
  const heroScene = new THREE.Scene();
  const carScene = new THREE.Scene();
  const carSilk = createSilk();
  renderer.setClearColor(0,0);
  carScene.add(carSilk);
  heroScene.environmentRotation.set(0, ENV_ROT_Y, 0);
  // key softbox of the bake (luci/studio.json → bakeLights.key) as a light for speculars and moving poses
  const keys = [];
  for (const [scene, aim] of [[heroScene, [0, 0.68, 0]], [carScene, [0, 0, 0]]]) {
    const key = new THREE.DirectionalLight(0xe4f6ff, 2.45);
    key.position.set(-2.2, 3.8, 2.3);
    key.target.position.fromArray(aim);
    scene.add(key, key.target);
    keys.push(key);
  }
  const carKey = keys[1];
  const carKeyBase = carKey.position.clone();
  carScene.environmentRotation.set(0, ENV_ROT_Y, 0);

  const heroCam = new THREE.PerspectiveCamera(HERO_FOV, 1, 0.02, 80);
  const carCam = new THREE.PerspectiveCamera(CAR.fov, 1, 0.1, 60);
  carCam.position.set(0, 0, CAR.D);
  const rtCam = carCam.clone();

  let rt = null,displayPrimed=false;
  const rtType = halfOK ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const mobile = compact;
  const post = createPost(renderer, rtType, { taps: mobile ? 8 : 13, mobile });
  const software = /swiftshader|llvmpipe/i.test(context.getParameter(context.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || context.RENDERER));
  // Offscreen HDR surfaces carry MSAA. Preserve the final frame's native
  // sampling density, including after a particularly slow shader compile.
  const ceiling = software ? .96 : 1;
  let resolutionScale=ceiling,late=0,good=0;
  let stableSeconds=0,restored=false;
  function ensureRT(w, h) {
    if (rt && rt.width === w && rt.height === h) return;
    rt?.dispose();
    // A tiny display can cover seven source pixels per screen pixel.
    // Prefilter that footprint instead of resolving individual speculars.
    const minify=h<=448;
    rt = new THREE.WebGLRenderTarget(w,h,{
      type:rtType,samples:h<=640?4:mobile||software?0:2,
      colorSpace:THREE.LinearSRGBColorSpace,depthBuffer:true,
      generateMipmaps:minify,minFilter:minify?THREE.LinearMipmapLinearFilter:THREE.LinearFilter
    });
    renderer.initRenderTarget(rt);
    if (glass) glass.material.uniforms.tRT.value = rt.texture;
  }

  // environment -----------------------------------------------------
  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = await skySource;
  await nextPaint();
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const env = pmrem.fromEquirectangular(hdr).texture;
  heroScene.environment = env;
  heroScene.environmentIntensity=.73;
  await nextPaint();
  function skyMesh(rotY, R = 40) {
    return new THREE.Mesh(new THREE.SphereGeometry(R, 64, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: hdr }, uRot: { value: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(rotY)) } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tMap; uniform mat3 uRot; varying vec3 vDir;
        void main(){ vec3 d = normalize(uRot * vDir); vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y,-1.0,1.0)) * 0.31830989 + 0.5);
        gl_FragColor = vec4(texture2D(tMap, uv).rgb, 1.0); }`
    }));
  }
  // instruments: the same studio plus black flags, as in product photography — dark bands give
  // brushed and polished steel its edges (world directions at rest; they move with the raking sweep)
  {
    const envScene = new THREE.Scene();
    // Capture the sky and photographic flags in a fixed order, independent of the depth buffer.
    const sky=skyMesh(0);sky.renderOrder=-2;envScene.add(sky);
    const toEnv = new THREE.Matrix4().makeRotationY(-ENV_ROT_Y);
    const flag = (dir, wDeg, hDeg, shade = 0) => {
      const R = 30;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * R * Math.tan(THREE.MathUtils.degToRad(wDeg / 2)), 2 * R * Math.tan(THREE.MathUtils.degToRad(hDeg / 2))),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(shade, shade, shade), side: THREE.DoubleSide, depthWrite:false, depthTest:false }));
      m.position.copy(v3(...dir).normalize().applyMatrix4(toEnv).multiplyScalar(R));
      m.lookAt(0, 0, 0);
      m.renderOrder=shade>1?1:0;envScene.add(m);
    };
    flag([-0.9, 0.02, 0.43], 34, 130);          // left card
    flag([0.9, 0.02, 0.43], 34, 130);           // right card
    flag([0.0, 0.8, 0.6], 44, 18, 0.02);        // top card in front: a dark line across flat faces
    flag([0.0, -0.9, 0.42], 70, 28, 0.015);     // dark floor card in front
    flag([-0.35, 0.05, -0.94], 16, 120, 0.01);  // narrow card behind, for rim definition
    // Narrow white softboxes travel along the edge without lifting the whole metal.
    flag([-.7,.14,.71], 6.2, 102, 6.8);
    flag([.71,.08,.70], 7.1, 110, 5.85);
    flag([.09,.06,.99], 13.5, 89, .054);
    flag([-.11,.13,.98], 4, 97, 3.15);
    flag([.1,.64,-.83], 56, 7, 4.35);
    carScene.environmentIntensity=.61;
    carScene.environment = pmrem.fromScene(envScene, 0, 0.1, 100).texture;
  }

  // size --------------------------------------------------------------
  let vw = 1, vh = 1, aspect = 1, Hw = 1;
  function setSize(w, h) {
    vw = w; vh = h; aspect = w / h;
    const density = Math.min(Math.max(window.devicePixelRatio||1,software?1:1.13),mobile?2:2.1,Math.sqrt((mobile?1536000:3317760)/(vw*vh)));
    renderer.setPixelRatio(density*resolutionScale);
    renderer.setSize(w, h, false);
    heroCam.aspect = aspect; heroCam.updateProjectionMatrix();
    carCam.aspect = aspect; carCam.updateProjectionMatrix();
    Hw = 2 * CAR.D * Math.tan(THREE.MathUtils.degToRad(CAR.fov / 2));
    const px = renderer.getDrawingBufferSize(new THREE.Vector2());
    carSilk.material.uniforms.uResolution.value.copy(px);
    layoutCache.clear();
    computeHeroCamera();
  }

  // ------------------------------------------------------------------ workstation
  let bulb=null;
  let station = null, glass = null, mixer = null, action = null, stationMats = [], animDur = 0;
  // opening: the studio lights come on, then the movement
  const intro = { t: -1, exp: 1, key: 1 };
  function updateIntro(dt) {
    if (intro.t < 0 || reduced) return;
    intro.t+=dt;
    intro.key=.58+.42*smoothstep(0,1.12,intro.t);
  }
  const glassInfo = { center: v3(), right: v3(), up: v3(), normal: v3(), w: 0.402, h: 0.242 };
  const hero0 = { pos: v3(), quat: new THREE.Quaternion() };
  const heroBase = {};

  function computeHeroCamera() {
    const f = heroFrame(vw, vh);
    const q = new THREE.Quaternion(...HERO.quat);
    const fwd = v3().set(0, 0, -1).applyQuaternion(q);
    const right = v3().set(1, 0, 0).applyQuaternion(q);
    const up = v3().set(0, 1, 0).applyQuaternion(q);
    const centre = v3().fromArray(HERO.camPos).addScaledVector(fwd, HERO.axisDepth).addScaledVector(right, f.ox).addScaledVector(up, f.oy);
    const dist = (f.H / 2) / Math.tan(THREE.MathUtils.degToRad(HERO_FOV / 2));
    hero0.pos.copy(centre).addScaledVector(fwd, -dist);
    hero0.quat.copy(q);
    hero0.dist = dist;
    heroBase.pos = hero0.pos.clone(); heroBase.quat = q.clone(); heroBase.pivot = centre.clone();
    heroBase.up=up;heroBase.shift=f.oy-gate.oy;
  }

  async function loadStation() {
    const [g, lm, shadowTex] = await Promise.all([
      stationSource,
      loadTex('assets/light/station.webp'),
      loadTex('assets/light/ombra-contatto.png')
    ]);
    lm.flipY = false; lm.channel = 1; lm.colorSpace = THREE.SRGBColorSpace; // 8-bit sRGB-encoded copy of the linear bake
    const linearScale = g.asset?.extras?.lookdev?.linearScale ?? 8;
    const casters=new Map();
    station = g.scene;
    station.traverse(o => {
      if (!o.isMesh) return;
      if(/^bulb_lamp/.test(o.name)){bulb=o;o.geometry.computeBoundingSphere();}
      if (o.name === 'DisplayGlass') { glass = o; return; }
      const hasUV1 = o.geometry.hasAttribute('uv1');
      // These submeshes share a texture atlas. Separate their reflectance
      // without changing the UVs, baked shadows or animation bindings.
      const kind=/^(Display|ConsoleDisplay)/.test(o.name)?'bezel':
        /^(cushion_|rest_)/.test(o.name)?'upholstery':
        /^bulb_lamp/.test(o.name)?'lamp':
        /^(cable|hose)/.test(o.name)?'hose':
        /^(base_arm|table_arm)/.test(o.name)?'tray':
        /^(baseHousing|basePlate|baseLimit|mainPlate|baseLimb_MI|mainFrame_misc|footFrame|base_misc)/.test(o.name)?'plinth':
        /^(limb_|upperLimb_|joint[1-7]_|foreHousing|rearHousing)/.test(o.name)?'alloy':'shell';
      const finish=m=>{
        const key=m.uuid+'-'+kind;
        if(!casters.has(key)){
          const separate=m.clone();
          if(kind==='hose'||kind==='alloy'||kind==='tray')separate.normalMap=null;
          else if(separate.normalMap)separate.normalScale.multiplyScalar(kind==='upholstery'?.34:.24);
          if(separate.map)separate.map.anisotropy=4;
          patchMaterial(separate,hasUV1?lm:null,linearScale,kind);
          casters.set(key,separate);
        }
        return casters.get(key);
      };
      o.material=Array.isArray(o.material)?o.material.map(finish):finish(o.material);
    });
    stationMats = collectMaterials(station).filter(m => m.userData.md);
    // portal on the physical display
    glass.geometry.computeBoundingBox();
    glass.material = portalMaterial(glass.geometry.boundingBox);
    if (rt) glass.material.uniforms.tRT.value = rt.texture;
    heroScene.add(station);
    const contact=workstationContactShadow(THREE,shadowTex);
    contact.material.opacity=.58;
    contact.material.blendSrcAlpha=THREE.OneFactor;
    contact.material.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
    heroScene.add(contact);
    if (g.animations.length) {
      mixer = new THREE.AnimationMixer(station);
      action = mixer.clipAction(g.animations[0]);
      action.play(); action.paused = true; action.time = 0;
      animDur = g.animations[0].duration;
      mixer.update(0);
    }
    setLM(stationMats, 1);
    station.updateMatrixWorld(true);
    readGlass();
    // Reserve the multisample buffer while the studio textures are live.
    // Avoid first-frame resolve problems on drivers that recycle old targets.
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(post.target);
    renderer.setRenderTarget(previous);
    intro.t = 0;
  }

  const _c = [v3(), v3(), v3(), v3()];
  function readGlass() {
    const bb = glass.geometry.boundingBox;
    glass.updateWorldMatrix(true, false);
    const mw = glass.matrixWorld;
    const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
    _c[0].set(bb.min.x, cy, cz); _c[1].set(bb.max.x, cy, cz); _c[2].set(cx, bb.min.y, cz); _c[3].set(cx, bb.max.y, cz);
    for (const c of _c) c.applyMatrix4(mw);
    glassInfo.center.set(cx, cy, cz).applyMatrix4(mw);
    glassInfo.right.subVectors(_c[1], _c[0]); glassInfo.w = glassInfo.right.length(); glassInfo.right.normalize();
    glassInfo.up.subVectors(_c[3], _c[2]); glassInfo.h = glassInfo.up.length(); glassInfo.up.normalize();
    glassInfo.normal.crossVectors(glassInfo.right, glassInfo.up).normalize();
  }

  // A single, short, articulated move into the rest pose. Entering the
  // monitor freezes the joints so reversing the scroll retraces the same shot.
  const heroAnim = { clock:0, done:reduced, lm:reduced?1:0 };
  const bulbPos=v3();
  const lamp={x:0,y:0,light:0};
  function stageLight(crossing){
    const t=reduced||heroAnim.done||crossing>.001?1:clamp(heroAnim.clock/3.05,0,1);
    const orbit=(!reduced?.043*Math.sin(time*.49)+.23*pointer.sx:0)+
      (1-smoothstep(.04,.89,t))*.78;
    for(const m of stationMats){
      const u=m.userData.md.u;
      u.uUnveil.value=t+.306*(1-smoothstep(.13,.82,t));
      u.uStudio.value=orbit;
    }
    if(bulb){
      bulbPos.copy(bulb.geometry.boundingSphere.center).applyMatrix4(bulb.matrixWorld).project(heroCam);
      lamp.x=(bulbPos.x*.5+.5)*vw;lamp.y=(.5-.5*bulbPos.y)*vh;
      lamp.light=smoothstep(.59,.87,t)*(1-smoothstep(0,.12,crossing));
    }
    return t;
  }
  function updateHeroAnim(dt,crossing) {
    if (!action) return;
    if(crossing>=.001 && heroAnim.clock===0) {heroAnim.done=true;heroAnim.lm=1;}
    if (!heroAnim.done && crossing<.001) {
      heroAnim.clock+=dt;
      const t=clamp(heroAnim.clock/3.1,0,1);
      action.time=(animDur-.001)*.828*(1-(t*.39+.61*smoothstep(0,1,t)));
      mixer.update(0);
      if (t===1) heroAnim.done=true;
    }
    const target=heroAnim.done?1:0;
    heroAnim.lm+=(target-heroAnim.lm)*(1-Math.exp(-dt/.34));
    setLM(stationMats,heroAnim.lm);
    keys[0].intensity=(1.74-.94*heroAnim.lm)*intro.key;
  }

  // ------------------------------------------------------------------ instruments
  const N = catalog.instruments.length;
  const items = catalog.instruments.map((ins, i) => ({ ins, i, root: new THREE.Group(), model: null, mats: [], lm: 0, bounds: null, mixer: null, act: null }));
  let rowReady=false,collectionReady=false;
  for (const it of items) carScene.add(it.root);

  let mirrorEnv = null;
  async function loadInstrument(it) {
    const [g, lm] = await Promise.all([loadGLTF(it.ins.model), loadTex(`assets/light/${it.ins.id}.webp`)]);
    lm.flipY = false; lm.channel = 1; lm.colorSpace = THREE.SRGBColorSpace;
    const linearScale = g.asset?.extras?.lookdev?.linearScale ?? 4;
    const model = g.scene;
    model.updateMatrixWorld(true);
    model.traverse(o => {
      if (!o.isMesh) return;
      // Restrict the projection to the engraved face of each moving part.
      if(o.geometry.hasAttribute('uv2')){
        const normals=o.geometry.getAttribute('normal');
        const axis=new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
        const arm=it.ins.id==='dental-tweezers';
        const posAttr=arm?o.geometry.getAttribute('position'):null;
        const facing=new Int8Array(normals.count);
        const n=new THREE.Vector3();
        for(let i=0;i<normals.count;i++){
          n.fromBufferAttribute(normals,i).applyNormalMatrix(axis);
          // Register the signature in the local orthonormal frame of the
          // broad outer face. The narrow edges and inner arms stay unmarked.
          const dot=arm?-.85048*n.y+.526*n.z:.3336*n.y+.9427*n.z;
          let printable=dot;
          if(arm){
            const pos=n.fromBufferAttribute(posAttr,i).applyMatrix4(o.matrixWorld);
            printable=(-.85048*pos.y+.526*pos.z)>.012?dot:-1;
          }
          facing[i]=Math.round(126*printable);
        }
        o.geometry.setAttribute('imprintSide',new THREE.Int8BufferAttribute(facing,1,true));
      }
      const hasUV1 = o.geometry.hasAttribute('uv1');
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        const finish=m.name.includes('mirror face')?'mirror':m.name==='Tapered satin'?'arms':hasUV1&&m.name==='Dental satin'?'satin':'steel';
        patchMaterial(m,hasUV1?lm:null,linearScale,finish,it.ins.id);
        m.userData.md && (m.userData.md.u.uFadeColor.value.setScalar(fadeLinear));
      });
    });
    it.mats = collectMaterials(model).filter(m => m.userData.md);
    model.updateMatrixWorld(true);
    // Measure real vertices once. Rotated node boxes exaggerate the diameter
    // of slender profiles and would shrink them during a full revolution.
    const box = new THREE.Box3().setFromObject(model,true);
    it.bounds = { box, len: box.max.x - box.min.x, centre: box.getCenter(v3()) };
    if (g.animations.length) {
      it.mixer = new THREE.AnimationMixer(model);
      it.act = it.mixer.clipAction(g.animations[0]);
      it.act.play(); it.act.paused = true; it.act.time = 0; it.mixer.update(0);
      it.animDur = g.animations[0].duration;
      it.animClock = -1;
    }
    if (it.ins.id === 'mouth-mirror') setupMirror(it, model);
    it.model = model;
    it.root.add(model);
    model.position.set(0, 0, 0);
    for(const material of it.mats){
      for(const key of ['map','normalMap','lightMap','roughnessMap','aoMap']){
        const tex=material[key];if(tex)renderer.initTexture(tex);
      }
    }
    onInstrumentReady?.(it.i);
  }

  // near-field reflector for the mirror face (luci/studio.json → mirrorCloseUp)
  function setupMirror(it, model) {
    it.mirrorMats = it.mats.filter(m => m.userData.md.kind==='mirror');
    it.mirrorPending = true;
  }
  function buildMirrorEnv(it) {
    const mc = { normal: v3(0.376, 0.02, 0.925).normalize(), w: 0.245, h: 0.72, dist: 0.6, lateral: 0.066, roll: 26 };
    const cam = it.ins.sections[0].camera;
    const view = v3().fromArray(cam.eyeOffset).normalize().negate();
    const r = view.clone().sub(mc.normal.clone().multiplyScalar(2 * view.dot(mc.normal))).normalize();
    const pose = sectionPose(it, 0);
    const dWorld = r.clone().applyQuaternion(pose.quat).normalize();
    const envScene = new THREE.Scene();
    const R = 40;
    const sky=skyMesh(-ENV_ROT_Y,R);sky.renderOrder=-2;envScene.add(sky);
    const scale = R * 0.8 / mc.dist;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(mc.w * scale * 1.6, mc.h * scale), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest:false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec2 vUv; void main(){ float a = smoothstep(0.0, 0.62, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y); gl_FragColor = vec4(vec3(3.4, 3.5, 3.7) * a, 1.0); }'
    }));
    panel.position.copy(dWorld).multiplyScalar(R * 0.8);
    panel.lookAt(0, 0, 0);
    panel.rotateZ(THREE.MathUtils.degToRad(mc.roll));
    panel.translateX(mc.lateral * scale);
    // A slim negative fill alongside the softbox keeps the mirror edge legible.
    const dark=new THREE.Mesh(new THREE.PlaneGeometry(mc.w*scale*.9,mc.h*scale*1.6),
      new THREE.MeshBasicMaterial({color:0x242c38,side:THREE.DoubleSide,depthTest:false,depthWrite:false}));
    dark.position.copy(panel.position);dark.quaternion.copy(panel.quaternion);
    dark.translateX(-.263*scale);envScene.add(dark);
    envScene.add(panel);
    mirrorEnv = pmrem.fromScene(envScene, 0.02, 0.1, 100).texture;
    for (const m of it.mirrorMats) { m.envMap = mirrorEnv; m.envMapIntensity = 1; m.needsUpdate = true; }
    it.mirrorPending = false;
  }

  // ------------------------------------------------------------------ poses
  const carPose = (it, slot) => {
    const L = it.bounds ? it.bounds.len : 2;
    const s = (slot.h * Hw) / L;
    const q = new THREE.Quaternion().setFromAxisAngle(_v.set(0,0,1),slot.roll)
      .multiply(_q.setFromAxisAngle(_v2.set(0,1,0),slot.yaw))
      .multiply(_q2.setFromAxisAngle(_v.set(1,0,0),slot.pitch||0))
      .multiply(_q.setFromAxisAngle(_v2.set(0,0,1),-Math.PI/2));
    if(it.model&&it.ins.id==='dental-tweezers')q.multiply(_q.setFromAxisAngle(_v.set(1,0,0),-.492));
    const c = it.bounds ? it.bounds.centre.clone() : v3();
    const pos = v3(slot.x * Hw, slot.y * Hw, 0).sub(c.multiplyScalar(s).applyQuaternion(q));
    return { pos, quat: q, scale: s };
  };

  // catalogue camera → object transform in front of the fixed camera
  const layoutCache = new Map();
  function catalogRot(cam) {
    const eye = v3().fromArray(cam.target).add(v3().fromArray(cam.eyeOffset));
    _m.lookAt(eye, v3().fromArray(cam.target), v3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(_m);
    q.multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), THREE.MathUtils.degToRad(cam.rollDegrees)));
    return q; // camera → object space
  }
  let frame=detailFrame(1200,850,390,220);
  function setFrame(value){
    frame=value;
    layoutCache.clear();
  }
  const toWorld=(x,y)=>v3((x-vw*.5)*Hw/vh,(vh*.5-y)*Hw/vh,0);
  const fromAnchor=(point,pivot,scale,quat)=>({
    pos:point.clone().sub(pivot.clone().multiplyScalar(scale).applyQuaternion(quat)),quat,scale
  });
  const atPivot=(pose,pivot)=>pivot.clone().multiplyScalar(pose.scale).applyQuaternion(pose.quat).add(pose.pos);

  function sectionPose(it,k){
    const key=it.i+':'+k;
    if(layoutCache.has(key)) return layoutCache.get(key);
    if(!it.bounds) return carPose(it,carouselSlot(0,aspect,0,0,vh));
    const r=frame.subject, mobileFrame=frame.portrait, profile=k===2, grip=k===1;
    const cam=it.ins.sections[k].camera;
    const heel=grip&&it.ins.id==='dissecting-scalpel';
    const mirror=it.ins.id==='mouth-mirror',rings=it.ins.id==='metz-scissors';
    const pivot=profile?it.bounds.centre.clone():v3().fromArray(cam.target);
    if(grip)pivot.x=it.mats.find(m=>m.userData.studioRegistration)?.userData.studioRegistration[0]??pivot.x;
    // Keep the stamped face readable from left to right. A steeper
    // diagonal on narrower displays clears the adjacent text column.
    const facetGrip=grip&&it.mats.some(m=>m.userData.md.kind==='satin');
    const gripAngle=facetGrip?(mobileFrame?30:clamp(39+(1.65-aspect)*13,36,49)):(mobileFrame?31:34);
    const angle=profile?-(frame.pair?.angle||0):
      grip?gripAngle:mobileFrame?-26:-34;
    const quat=catalogRot({...cam,rollDegrees:-angle}).invert();
    if(profile&&mirror)quat.multiply(_q.setFromAxisAngle(_v.set(1,0,0),1.19));
    let scale,anchor;
    const unit=Hw/vh;
    const cx=profile&&frame.pair?frame.pair.toolX:r.x+r.w*(mobileFrame||profile?.5:grip?.50:mirror?.401:.49);
    const cy=profile&&frame.pair?frame.pair.toolY:r.y+r.h*(mobileFrame||profile?.5:grip?.5:mirror?.425:.47);
    const c=toWorld(cx,cy);
    if(profile){
      // A cylinder bounds every angle of a full turn, including scissor rings.
      const size=it.bounds.box.getSize(v3());
      const diameter=Math.hypot(size.y,size.z);
      const sn=Math.abs(Math.sin(angle*Math.PI/180)),cs=Math.abs(Math.cos(angle*Math.PI/180));
      scale=unit*Math.min(r.w/(size.x*cs+diameter*sn),r.h/(size.x*sn+diameter*cs))*.972;
      scale/=1+scale*diameter*.39/CAR.D;
      if(frame.pair)scale=unit*frame.pair.length/size.x;
      anchor=c.clone();
    }else if(grip){
      // Each handle has a different diameter. Frame its identifiable finish
      // or mechanism, retaining the collar of the mirror and both finger rings.
      const span=gripSpan[it.ins.id];
      scale=unit*Math.min(r.w*1.09,r.h*(mobileFrame?1.67:1.42))/span;
      scale/=1+scale*(rings?.082:.045)/CAR.D;
      anchor=c.clone();
    }else{
      const width=cam.width*(mirror?.72:mobileFrame?.96:.92);
      scale=unit*Math.min(r.w/width,r.h/(width*(mirror?.84:.68)));
      scale/=1+scale*(mirror?.065:.041)/CAR.D;
      // Anchor by the working point rather than the centre of the entire shaft.
      anchor=c.clone();
      if(!mirror)anchor.x-=r.w*unit*.112;
    }
    const pose={...fromAnchor(anchor,pivot,scale,quat),pivot,c};
    layoutCache.set(key,pose);
    return pose;
  }
  function mixPose(it,a,b,t,arc){
    const p0=a.pivot||it.bounds.centre,p1=b.pivot||it.bounds.centre;
    const p=p0.clone().lerp(p1,t);
    const w=atPivot(a,p0).lerp(atPivot(b,p1),t);
    w.y+=Math.sin(t*Math.PI)*Hw*arc;
    const q=a.quat.clone().slerp(b.quat,Math.min(1,t+.045*Math.sin(Math.PI*t)));
    const s=Math.exp(lerp(Math.log(a.scale),Math.log(b.scale),t)-.135*Math.sin(t*Math.PI));
    return {...fromAnchor(w,p,s,q),pivot:p};
  }

  // The lens moves in world space relative to the stationary base. Use
  // the same 4:3 gate for the fallback film and the real-time projection.
  const orbitY=v3(0,1,0),orbitX=v3(1,0,0);
  const tilt=new THREE.Quaternion(), pivot=v3(), sightAxis=v3();
  function openingCamera(out){
    const t=heroAnim.clock, pose=arrival(t);
    const scale=frameScale(t,aspect);
    const blend=smoothstep(.59,1,t/endTime);
    const distance=1/lerp(1/pose.distance,1/hero0.dist,blend*(1-pose.pull));
    const lensH=hero0.dist*2*Math.tan(HERO_FOV*Math.PI/360);
    const q=heroCam.quaternion.setFromAxisAngle(orbitY,pose.yaw)
      .multiply(heroBase.quat).multiply(tilt.setFromAxisAngle(orbitX,pose.pitch));
    // The device-specific composition is an optical shift. Keep the
    // physical path consistent. The last part eases into the responsive hero lens.
    const shift=heroBase.shift;
    pivot.set(pose.offsetX,pose.offsetY,pose.offsetZ).add(heroBase.pivot)
      .addScaledVector(heroBase.up,-shift);
    heroCam.position.copy(pivot)
      .addScaledVector(sightAxis.set(0,0,1).applyQuaternion(q),distance)
      .addScaledVector(sightAxis.set(0,1,0).applyQuaternion(q),shift/scale);
    heroCam.fov=Math.atan(lensH/(2*distance*scale))*360/Math.PI;
    heroCam.aspect=aspect/HERO.lens;
    heroCam.near=Math.max(.015,distance*.05);
    heroCam.far=distance+30;
    heroCam.updateProjectionMatrix();heroCam.updateMatrixWorld();
    return out;
  }

  // ------------------------------------------------------------------ crossing camera
  function crossingCamera(p) {
    // final pose: on the display normal, display up as camera up, bezel just outside the viewport
    const Ag = glassInfo.w / glassInfo.h;
    const Hv = (aspect <= Ag ? glassInfo.h : glassInfo.w / aspect) / OVERSCAN;
    const su = (aspect * Hv) / glassInfo.w, sv = Hv / glassInfo.h;
    if(p===0&&!reduced&&!heroAnim.done&&heroAnim.clock<endTime)
      return openingCamera({su,sv,Ag});
    const qF = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(glassInfo.right, glassInfo.up, glassInfo.normal));
    const e = lerp(p,smoothstep(0,1,p),.32);
    const eRot = smoothstep(0.08, 0.91, p);
    const eCtr = smoothstep(0.05, 0.81, p);
    const fov = lerp(HERO_FOV, FINAL_FOV, smoothstep(0.05, 1.0, p));
    const q = hero0.quat.clone().slerp(qF, eRot);
    // where the glass centre sits on screen at the start
    const fwd0 = v3(0, 0, -1).applyQuaternion(hero0.quat);
    const r0 = v3(1, 0, 0).applyQuaternion(hero0.quat), u0 = v3(0, 1, 0).applyQuaternion(hero0.quat);
    const rel = v3().subVectors(glassInfo.center, hero0.pos);
    const d0 = rel.dot(fwd0);

    const t0 = Math.tan(THREE.MathUtils.degToRad(HERO_FOV / 2));
    const c0x = rel.dot(r0) / (d0 * t0 * aspect), c0y = rel.dot(u0) / (d0 * t0);
    const h0 = glassInfo.h / (2 * d0 * t0);
    const tF = Math.tan(THREE.MathUtils.degToRad(FINAL_FOV / 2));
    const hF = glassInfo.h / Hv;     // nominal glass height / view height at the end
    const h = Math.exp(lerp(Math.log(h0), Math.log(hF), e));
    const tf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const d = glassInfo.h / (2 * h * tf);
    const cx = lerp(c0x, 0, eCtr), cy = lerp(c0y, 0, eCtr);
    const fwd = v3(0, 0, -1).applyQuaternion(q), right = v3(1, 0, 0).applyQuaternion(q), up = v3(0, 1, 0).applyQuaternion(q);
    heroCam.position.copy(glassInfo.center).addScaledVector(fwd, -d).addScaledVector(right, -cx * d * tf * aspect).addScaledVector(up, -cy * d * tf);
    heroCam.quaternion.copy(q);
    // A restrained anamorphic composition opens to a standard lens as
    // the camera approaches the glass. The screen fills pixel for pixel.
    heroCam.aspect=aspect/lerp(HERO.lens,1,smoothstep(.04,.82,p));
    heroCam.fov = fov;
    heroCam.near = Math.max(0.01, d * 0.05);
    heroCam.far = d + 30;
    heroCam.updateProjectionMatrix();
    heroCam.updateMatrixWorld();
    return { su, sv, Ag, dF: Hv / (2 * tF) };
  }

  // ------------------------------------------------------------------ frame
  const presenceOf = S => S.presence;
  let time = 0, silkTime = 0;
  // raking light: the studio (environment + key) swings across the steel when a view lands
  const sweep={off:0,from:0,t:1,dur:1.55,amount:0};
  function startSweep(amount,dur){
    if(reduced)return;
    sweep.from=sweep.off;sweep.t=0;sweep.dur=dur;sweep.amount=amount;
  }
  function updateSweep(dt){
    if(sweep.t<1){
      sweep.t=Math.min(1,sweep.t+dt/sweep.dur);
      const a=smoothstep(0,1,sweep.t);
      sweep.off=sweep.from*(1-a)+sweep.amount*Math.sin(Math.PI*a);
    }
    const off=sweep.off+(reduced?0:pointer.sx*.136+.06*Math.sin(time*.41));
    carScene.environmentRotation.y=ENV_ROT_Y+off;
    carKey.position.copy(carKeyBase).applyAxisAngle(_v.set(0,1,0),off*1.35);
    for(const it of items)for(const m of it.mats){
      const u=m.userData.md.u;
      u.uStudio.value=off;
      u.uSweep.value=it.i===wrap(lastCenter,N)&&!reduced?sweep.t:0;
    }
    for(const it of items)if(it.mirrorMats)for(const m of it.mirrorMats)m.envMapRotation.set(0,off*.57,0);
  }
  // Soft shadows track each diagonal and the final full-length pose.
  const SHADOW_INK = new THREE.Color(0x040608);
  function makeShadow(it, tex) {
    const mat = new THREE.MeshBasicMaterial({ color: SHADOW_INK, alphaMap: tex, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(560 / 1080, 1), mat);
    mesh.renderOrder = -500;
    it.shadow = mesh; it.shadowA = 1;
    carScene.add(mesh);
  }
  let lastCenter = -1, lastRow = 0, flowX = 0, grade = 1, dofAmt = 0;
  const bloomThreshold = 2.7;
  const finish = (o = {}) => ({ threshold: bloomThreshold, time, bloom: reduced ? .049 : .063, ...o });
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  if (!reduced) {
    const onPtr = e => { if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.pressure) return; pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; };
    window.addEventListener('pointermove', onPtr, { passive: true });
    window.addEventListener('pointerdown', onPtr, { passive: true });
  }
  let zoomBlur = 0, lastScale = 0;
  function placeItems(S,dt){
    const motion=reduced?0:1;
    const pres=presenceOf(S),tr=S.tr;
    const m=carouselMetrics(aspect,vh);
    for(const it of items){
      const rel=wrapRel(it.i-S.row,N);
      const selected=tr&&tr.i===it.i&&(S.mode==='product'||tr.t<1);
      const swapping=tr?.switching&&tr.t<.51&&it.i===tr.from;
      const slot=carouselSlot(rel,aspect,S.elapsed,motion,vh,S.mode==='hero'?S.p:1,it.i);
      let pose;
      if((selected||swapping)&&it.model){
        if(it.lastTr!==tr.id){
          it.lastTr=tr.id;
          it.before=it.drawn&&it.root.visible?{
            pos:it.root.position.clone(),quat:it.root.quaternion.clone(),scale:it.root.scale.x,
            pivot:it.lastPivot?.clone()
          }:carPose(it,carouselSlot(0,aspect,S.elapsed,motion,vh,1,it.i));
          if(selected&&tr.to.kind==='sec') startSweep(tr.to.k===1?-.61:.55,1.67);
        }
        const detail=tr.to.kind==='sec';
        const to=detail?sectionPose(it,tr.to.k):carPose(it,slot);
        // Objects enter and leave along their own track. Preserve a point on
        // the real mesh as the pivot through every camera and scale change.
        if(swapping){
          const a=smoothstep(0,.51,tr.t);
          const exit=carPose(it,{...slot,x:0,y:-.39,h:.11});
          pose=mixPose(it,it.before,exit,a,.025);
          it.root.visible=a<.98;
          setFade(it.mats,a*.69);
        }else{
          const source=tr.switching?carPose(it,{...slot,x:0,y:-.39,h:.11}):it.before;
          const t=tr.switching?clamp((tr.t-.31)/.69,0,1):tr.t;
          pose=mixPose(it,source,to,ease(t),detail?.036:.024);
          it.root.visible=!tr.switching||t>.045;
          setFade(it.mats,tr.switching?.64*(1-smoothstep(0,.44,t)):0);
          if(detail&&tr.t>=1&&!reduced){
            it.dwell=(it.dwellKey===tr.id?it.dwell:0)+dt;it.dwellKey=tr.id;
            const size=1+(tr.to.k===2?.009:.027)*(1-Math.exp(-it.dwell/5));
            pose.pos=to.c.clone().lerp(pose.pos,size);pose.scale*=size;
          }
          if(detail&&tr.to.k===2&&t>.91){
            const angle=(S.spin+(reduced?0:.15*Math.sin((it.dwellKey===tr.id?it.dwell:0)*.62)))*smoothstep(.91,1,t);
            const c=it.bounds.centre;
            const q=pose.quat.clone().multiply(_q2.setFromAxisAngle(_v.set(1,0,0),angle));
            pose={...fromAnchor(atPivot(pose,c),c,pose.scale,q),pivot:c};
          }
        }
        it.lastPivot=pose.pivot;
      }else{
        const out=1-pres;
        slot.x+=Math.sign(rel||1)*out*(m.halfW+m.spacing*1.5);
        slot.y-=out*.06;
        pose=carPose(it,slot);
        it.lastPivot=null;
        const aperture=S.mode==='hero'?Math.max(m.halfW,.86):m.halfW;
        it.root.visible=Math.abs(slot.x)<aperture+Math.max(m.spacing,.5*slot.h*Math.abs(Math.sin(slot.roll)))*1.25;
        setFade(it.mats,Math.min(.975,slot.fade*5.45));
      }
      if(it.mirrorMats&&it.bounds){
        const c=atPivot(pose,v3().fromArray(it.ins.sections[0].camera.target));
        for(const m of it.mirrorMats){
          const u=m.userData.md.u;
          u.uMirrorX.value=-c.x;u.uMirrorY.value=-c.y;u.uMirrorScale.value=pose.scale*.294;
        }
      }
      const gripLight=selected&&S.mode==='product'&&S.k===1?smoothstep(.55,1,tr.t):0;
      const focus=gripLight?sectionPose(it,1).c:null;
      const coating=S.finishes?.[it.i]||0;
      const damp=reduced||it.coat===undefined?1:1-Math.exp(-dt/.094);
      it.coat=coating;
      for(const m of it.mats){
        const u=m.userData.md.u,weights=u.uCoat.value;
        weights.x+=((coating===1?1:0)-weights.x)*damp;
        weights.y+=((coating===2?1:0)-weights.y)*damp;
        u.uMacro.value.set(-(focus?.x||0),-(focus?.y||0),gripLight*.21);
      }
      it.drawn=!!it.model;
      it.root.position.copy(pose.pos);
      it.root.quaternion.copy(pose.quat);
      it.root.scale.setScalar(pose.scale);
      // lightmap only when the instrument is still in a detail pose
      const still = selected && tr.t >= 1 && tr.to.kind === 'sec' && !(it.act && it.animClock >= 0) && Math.abs(S.spin || 0) < 0.003;
      if(reduced)it.lm=still?1:0;
      it.lm += ((still ? 1 : 0) - it.lm) * (1 - Math.exp(-dt / (still ? 0.3 : 0.06)));
      setLM(it.mats, it.lm);
      // scissors: open and close once when the blades come into view
      if (it.act) {
        if (selected && tr.t >= 1 && tr.to.kind === 'sec' && tr.to.k === 0 && it.animKey !== tr.id && !reduced) { it.animKey = tr.id; it.animClock = 0; }
        if (it.animClock >= 0) {
          it.animClock += dt;
          const T = it.animDur;
          const ph = it.animClock / (T * 1.6);
          it.act.time = Math.min(T - 1e-4, T * Math.sin(Math.min(1, ph) * Math.PI));
          it.mixer.update(0);
          if (ph >= 1) { it.animClock = -1; it.act.time = 0; it.mixer.update(0); }
        }
      }
      if (it.mirrorPending && it.bounds && vw > 1) buildMirrorEnv(it);
      
      if (selected) {
        // push-in speed drives the zoom blur
        const ls = Math.log(Math.max(1e-4, it.root.scale.x));
        const v = dt > 0 && lastScale ? Math.abs(ls - lastScale) / dt : 0;
        lastScale = ls;
        zoomBlur += (Math.min(0.012, v * 0.003) * (tr.t < 1 ? 1 : 0) - zoomBlur) * (1 - Math.exp(-dt / 0.08));
      }
      if (it.shadow) {
        const sl = carouselSlot(rel,aspect,S.elapsed,motion,vh,S.mode==='hero'?S.p:1,it.i);
        if (!selected) { const m = carouselMetrics(aspect,vh); sl.x += Math.sign(rel || 1) * (1 - pres) * (m.halfW + m.spacing * 1.5); sl.y -= (1 - pres) * 0.06; }
        const profile=selected&&S.mode==='product'&&S.k===2;
        const target = selected && S.mode === 'product' ? profile?.69*smoothstep(.64,1,tr.t):0 : 1;
        if(reduced)it.shadowA=target;
        it.shadowA += (target - it.shadowA) * (1 - Math.exp(-dt / (target ? 0.35 : 0.12)));
        const z = -0.9, k = (CAR.D - z) / CAR.D;
        if(profile){
          const goal=sectionPose(it,2);
          it.shadow.position.set(goal.c.x*k,(goal.c.y-.014*Hw)*k,z);
          it.shadow.scale.setScalar(goal.scale*it.bounds.len*1.09*k);
          it.shadow.rotation.z=THREE.MathUtils.degToRad(90-(frame.pair?.angle||0)-12);
        }else{
          it.shadow.position.set((sl.x-.021)*Hw*k,(sl.y-.069*sl.h)*Hw*k,z);
          it.shadow.scale.setScalar(sl.h*Hw*1.097*k);
          it.shadow.rotation.z=sl.roll-THREE.MathUtils.degToRad(12);
        }
        it.shadow.material.opacity=.86*it.shadowA*(1.-sl.fade*2.42);
        it.shadow.visible = it.root.visible && it.shadow.material.opacity > 0.005;
      }
    }
  }

  function render(S, dt, now, throttled=false) {
    if(!reduced) time+=dt;
    const resting=(S.mode==='product'&&S.tr?.t>=1&&Math.abs(S.spin-S.spinTarget)<.003)||
      (S.mode==='hero'&&heroAnim.done&&S.p===0&&!S.travel);
    if(!resting){restored=false;stableSeconds=0;}
    else stableSeconds+=Math.min(.1,dt);
    if(!throttled&&!reduced&&!resting){
      if(dt>.042&&dt<.19){late++;good=0;}
      else if(dt<.031){late=Math.max(0,late-1);good++;}
    }
    const minScale=mobile?.79:.86;
    if(late>32&&resolutionScale>minScale&&!resting){
      resolutionScale=Math.max(minScale,resolutionScale*.92);late=good=0;setSize(vw,vh);
    }
    if(!restored&&stableSeconds>.72||good>155){
      if(resolutionScale<ceiling-.001){resolutionScale=ceiling;setSize(vw,vh);}
      restored=resting;good=late=0;
    }
    if (!reduced) silkTime += dt * 0.347;
    carSilk.material.uniforms.uTime.value = silkTime;
    // background grade per phase and silk drift that follows the row
    grade += ((S.mode === 'product' ? S.k===2?2:1.48 : 1) - grade) * (reduced?1:1-Math.exp(-dt/.29));
    carSilk.material.uniforms.uGrade.value = grade;
    const dRow = S.row - lastRow; lastRow = S.row;
    if (Math.abs(dRow) < 2 && !reduced) flowX += dRow * 0.16;
    carSilk.material.uniforms.uFlow.value.set(flowX, 0);
    const c = Math.round(S.row);
    if (c !== lastCenter) { if (lastCenter !== -1 && S.mode === 'carousel') startSweep(0.35, 1.3); lastCenter = c; }
    updateSweep(dt);
    updateIntro(dt);
    renderer.toneMappingExposure = TONE.exposure * intro.exp;
    // focus pull: macro depth of field once a detail view lands
    const dofT = !mobile && S.mode === 'product' && S.k!==2 && S.tr ? .22*smoothstep(.45,1,S.tr.t) : 0;
    dofAmt += (dofT - dofAmt) * (1 - Math.exp(-dt / 0.25));
    // hero: a few tenths of a degree of parallax under the pointer
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt / 0.6));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt / 0.6));
    if (heroBase.pos) {
      const right = _v.set(1, 0, 0).applyQuaternion(heroBase.quat);
      const qr = new THREE.Quaternion().setFromAxisAngle(_v2.set(0, 1, 0), -pointer.sx * 0.005).multiply(_q.setFromAxisAngle(right, -pointer.sy * 0.003));
      hero0.pos.copy(heroBase.pos).sub(heroBase.pivot).applyQuaternion(qr).add(heroBase.pivot);
      hero0.quat.copy(qr).multiply(heroBase.quat);
    }
    placeItems(S, dt);
    post.settings.uCutout.value=S.mode==='hero'?1:0;
    const field=post.settings.uRow.value;
    const spread=S.mode==='carousel'?S.presence:S.mode==='hero'?smoothstep(.923,1,S.p):0;
    const join=S.mode==='product'&&S.k!==2?1-S.presence:0;
    const feather=(frame.fadeSize||0)/vh;
    post.settings.uSoft.value.set(spread,join,(frame.fadeBottom||0)/vh+feather,feather*1.25);
    if(spread>0){
      const metrics=carouselMetrics(aspect,vh);
      // Interpolate the optical plane as well as the models. The focal
      // direction must not jump the instant a new caption comes in.
      const base=Math.floor(S.row),p=smoothstep(.22,.78,S.row-base);
      const optical=delta=>carouselSlot(0,aspect,S.elapsed,reduced?0:1,vh,1,wrap(base+delta,N));
      const a=optical(0),b=optical(1);
      const pixels=Math.min(mobile?2.8:3.85,vh*renderer.getPixelRatio()*.0039);
      field.set(.5+lerp(a.y,b.y,p),Math.tan(lerp(a.roll,b.roll,p))/aspect,metrics.spacing/aspect,pixels*spread);
    }else field.w=0;

    if (S.mode === 'hero' && station) {
      // the studio turns a little with the pointer: highlights glide over the shell, the chrome and the glass
      if (!reduced) heroScene.environmentRotation.y = ENV_ROT_Y + pointer.sx * 0.34 * (1 - smoothstep(0, 0.4, S.p));
      updateHeroAnim(dt, S.p);
      station.updateMatrixWorld(true);
      readGlass();
      const g = crossingCamera(S.p);
      const reveal=stageLight(S.p);
  
      // At rest and in passage the monitor always carries the actual collection.
      glass.material.uniforms.uArrival.value=1-smoothstep(.29,.64,reveal);
      glass.material.uniforms.uDisplay.value=smoothstep(.465,.798,reveal);
      glass.material.uniforms.uSheen.value = smoothstep(.16,.71,reveal)*(1.-smoothstep(.26,.89,S.p));
      glass.material.uniforms.uLens.value = reduced ? 0 : Math.sin(Math.PI * smoothstep(0.8, 1.0, S.p)) * 0.06;
      const relCam = _v.subVectors(heroCam.position, glassInfo.center);
      const len = relCam.length() || 1;
      glass.material.uniforms.uView.value.set(relCam.dot(glassInfo.right) / len, relCam.dot(glassInfo.up) / len);
      {
        // carousel rendered into the monitor with a frustum that contains the full-screen view
        const t = Math.tan(THREE.MathUtils.degToRad(CAR.fov / 2));
        const tv = t / g.sv, th = (aspect * t) / g.su;
        rtCam.position.copy(carCam.position); rtCam.quaternion.copy(carCam.quaternion);
        rtCam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tv));
        rtCam.aspect = th / tv;
        rtCam.near = carCam.near; rtCam.far = carCam.far;
        rtCam.updateProjectionMatrix();
        // texture size follows the projected size of the glass
        const dist = heroCam.position.distanceTo(glassInfo.center);
        const projH = glassInfo.h / (2 * dist * Math.tan(THREE.MathUtils.degToRad(heroCam.fov / 2))) * vh * renderer.getPixelRatio();
        const maxH = Math.min(renderer.capabilities.maxTextureSize / g.Ag, mobile?1450:1920);
        const steps = [mobile?256:320, 448, 640, 960, 1280, 1664, 1920];
        let h = steps.find(s => s >= projH * (projH<194?1.63:1.05)) || maxH;
        h = Math.min(h, maxH);
        // Warm the monitor's multisample resolve independently of the
        // main HDR buffer. Discard its small first attachment before use.
        if(!displayPrimed){
          ensureRT(80,48);
          renderer.setRenderTarget(rt);
          renderer.render(carScene,rtCam);
          renderer.setRenderTarget(null);
          displayPrimed=true;
        }
        ensureRT(Math.round(h * g.Ag), Math.round(h));
        const px = renderer.getDrawingBufferSize(new THREE.Vector2());
        const u = carSilk.material.uniforms;
        u.uFragMap.value.set(px.x / (rt.width * g.su), px.y / (rt.height * g.sv), px.x * (0.5 - 0.5 / g.su), px.y * (0.5 - 0.5 / g.sv));
        renderer.setRenderTarget(rt);
        renderer.render(carScene, rtCam);
        renderer.setRenderTarget(null);
        u.uFragMap.value.set(1, 1, 0, 0);
        glass.material.uniforms.tRT.value = rt.texture;
      }
      const rack=heroAnim.done||reduced||S.p>0?0:1-smoothstep(.46,1.79,heroAnim.clock);
      if(rack>.001){
        // Focus initially on the monitor hinge, then open the depth of field.
        const focus=-_v.copy(glassInfo.center).applyMatrix4(heroCam.matrixWorldInverse).z;
        const maxR=clamp(vh*renderer.getPixelRatio()*.0049,1.65,mobile?2.45:5.2);
        post.render(heroScene,heroCam,finish({dof:rack,focus,maxR}));
      }else post.render(heroScene, heroCam, finish());
    } else if (S.mode === 'hero') {
      post.render(heroScene, heroCam, finish());
    } else {
      post.render(carScene, carCam, finish({ dof: dofAmt, focus: CAR.D, maxR: (mobile ? 0.008 : 0.011) * vh * renderer.getPixelRatio(), zoom: reduced ? 0 : zoomBlur }));
    }
  }



  // The actual glass plane follows the animated arm and the crossing camera.
  // Only test this rectangle, without traversing the workstation geometry.
  const sight=v3(),offset=v3();
  function overDisplay(x,y){
    if(!glass)return false;
    const {center,right,up,normal,w,h}=glassInfo;
    const eye=heroCam.position;
    sight.set(2*x/vw-1,1-2*y/vh,.5).unproject(heroCam).sub(eye);
    const dot=sight.dot(normal);
    if(Math.abs(dot)<1e-8)return false;
    offset.subVectors(eye,center);
    const distance=-offset.dot(normal)/dot;
    if(distance<=0)return false;
    offset.addScaledVector(sight,distance);
    return Math.abs(offset.dot(right))<=w/2&&Math.abs(offset.dot(up))<=h/2;
  }
  const slotsPx=S=>hitSlots(N,S.row,aspect,vh,S.elapsed,reduced?0:1);

  // -------------------------------------------------------------- boot
  setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  const view = {
    kind: 'gl',lamp,software,
    setSize,
    render,
    slotsPx,overDisplay,
    setFrame,
    primeFinishes(selected){
      for(const it of items){
        const index=selected[it.i]||0;
        it.coat=index;
        for(const m of it.mats)m.userData.md.u.uCoat.value.set(index===1?1:0,index===2?1:0);
      }
    },
    hasModel: i => !!items[i].model,
    alignIntro(seconds) {
      // If decoding the 3D assets takes a moment, continue from the exact pose
      // already on screen in the small pre-rendered sequence.
      if(!action||reduced)return;
      intro.t=heroAnim.clock=seconds;
      const t=clamp(seconds/3.1,0,1);
      heroAnim.done=t===1;
      heroAnim.lm=1-Math.exp(-Math.max(0,seconds-3.1)/.34);
      action.time=(animDur-.001)*.828*(1-(t*.39+.61*smoothstep(0,1,t)));
      mixer.update(0);
    },
    restart(){
      intro.t=0;intro.key=.58;heroAnim.clock=0;heroAnim.done=false;heroAnim.lm=0;
      pointer.x=pointer.sx=pointer.y=pointer.sy=0;
      updateHeroAnim(0,0);
    },
    get settled(){return heroAnim.done;},
    get collectionReady(){return collectionReady;},
    get stationReady() { return !!station && intro.t>=0 && rowReady; },
    heroFrame: () => heroFrame(vw, vh)
  };

  // Prioritise the selected instrument and its neighbours, including deep links.
  const order=pack.order;
  const shadows=Promise.allSettled(items.map(async it=>{
    const texture=await loadTex('assets/shadows/'+it.ins.id+'.webp');
    renderer.initTexture(texture);makeShadow(it,texture);
  }));
  const queue=order.slice();
  async function consume(){
    while(queue.length){
      const it=items[queue.shift()];
      await loadInstrument(it);
      if(queue.length)await nextPaint();
    }
  }
  async function prepare(){
    const chair=loadStation().then(()=>{rowReady=true;});
    const workers=Array.from({length:mobile?2:3},consume);
    await Promise.all([chair,shadows,...workers]);
    await nextPaint();
    for(const it of items)if(it.mirrorPending)buildMirrorEnv(it);
    pmrem.dispose();hdr.dispose();
    await nextPaint();
    // Compile the actual HDR shader variants before returning the collection.
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(post.target);
    let programs;
    try{programs=[renderer.compileAsync(carScene,carCam),renderer.compileAsync(heroScene,heroCam)];}
    finally{renderer.setRenderTarget(previous);}
    await Promise.all(programs);
    collectionReady=items.every(it=>it.model)&&rowReady;
  }
  prepare().catch(onError);
  return view;
}
