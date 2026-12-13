// One studio in linear space for the chair, its live monitor and the collection.
import * as THREE from 'three';
export const AGX_LOOK={power:1.2,sat:1.1};
// Reuse the studio's own linear radiance to withdraw a single subject at
// the midpoint of a change, without a dark frame or a second visible mesh.
export const detailLight = /* glsl */ ` 
vec3 detailLight(vec2 p,float profile){
  float backdrop=exp(-p.x*p.x*1.12-(p.y-.04)*(p.y-.04)*3.9);
  float horizon=exp(-p.x*p.x*2.9-(p.y+.039)*(p.y+.039)*33.);
  vec2 light=p-vec2(0.,-.032);
  float spot=exp(-dot(light,light)*4.7);
  vec3 macro=vec3(.006,.007,.0085)+vec3(.016,.022,.027)*spot+vec3(.004,.006,.007)*backdrop;
  vec3 span=vec3(.006,.007,.008)+vec3(.015,.018,.023)*backdrop+vec3(.008,.010,.014)*horizon;
  return mix(macro*.74,span*.63,profile);
}
`;
const FRAG=/* glsl */ `
${detailLight}
uniform vec2 uResolution, uFlow;
uniform vec4 uFragMap;
uniform float uTime,uGrade;
void main(){
  vec2 uv=(gl_FragCoord.xy*uFragMap.xy+uFragMap.zw)/uResolution;
  float aspect=uResolution.x/uResolution.y;
  vec2 p=(uv-.5)*vec2(max(.71,aspect),1.);
  vec3 c;
  {
    float detail=smoothstep(1.,1.44,uGrade);
    float profile=smoothstep(1.48,1.96,uGrade);
    float drift=.032*sin(uTime*.36+uFlow.x*.45);
    float ray=p.x*.48+p.y-.15+drift;
    vec2 m=p-vec2(-.21,.17);
    float key=exp(-dot(m,m)*1.99-ray*ray*3.9);
    float slash=exp(-sqrt((ray-.061)*(ray-.061)+.0043)*8.6-dot(m,m)*2.);
    float backdrop=exp(-p.x*p.x*1.12-(p.y-.04)*(p.y-.04)*3.9);
    vec3 studio=vec3(.006,.007,.0085)+vec3(.02,.022,.025)*backdrop;
    studio+=vec3(.040,.045,.052)*key+vec3(.011,.013,.016)*slash;
    studio*=.37+.63*smoothstep(-.5,-.16,p.y);
    c=mix(studio*.68,detailLight(p,profile),detail);
  }
  gl_FragColor=vec4(c,0.);
}`;
export function createSilk(){
  const mat=new THREE.ShaderMaterial({
    uniforms:{uResolution:{value:new THREE.Vector2(1,1)},uFragMap:{value:new THREE.Vector4(1,1,0,0)},
      uTime:{value:0},uGrade:{value:0},uFlow:{value:new THREE.Vector2()}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:FRAG,
    depthTest:false,depthWrite:false,toneMapped:false
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat);
  mesh.renderOrder=-1000;mesh.frustumCulled=false;return mesh;
}
