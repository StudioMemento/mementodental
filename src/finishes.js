// Coordinates are measured along the long axis of each mesh, from -1 to +1.
// Each row has plated zones totalling exactly one unit of length.
// The remaining unit retains the original silver surface.
export const finishes=['silver','black','elite'];
export const inlays={
  'coricama':        [.262,-.238,.238],
  'mouth-mirror':    [.394,.350,.956],
  'metz-scissors':   [.280,.280,1],
  'sickle-probe':    [.325,.184,.859],
  'dental-tweezers': [.245,-.225,.530],
  'angled-probe':    [.315,.172,.857],
  'curved-probe':    [.320,.183,.863],
  'scaler-13-14':    [.279,-.221,.221],
  'composite-scalpel':[.367,.207,.840],
  'scalpel':         [.400,.245,.845],
  'dissecting-scalpel':[.391,.391,1]
};
export const dualEnd=id=>id==='coricama'||id==='scaler-13-14';
// From the actual laser-etched band to the camera. All eleven pieces
// use the same complete lockup. Only its physical width and mounting vary.
export const gripSpan={
  'coricama':.544, 'mouth-mirror':.565, 'metz-scissors':.434,
  'sickle-probe':.56,'dental-tweezers':.516,'angled-probe':.575,
  'curved-probe':.57,'scaler-13-14':.452,
  'composite-scalpel':.612,'scalpel':.558,'dissecting-scalpel':.49
};
export const surfaceGLSL = /*glsl*/`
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
`;


// Only request the extra resources of an edition when a visitor selects it.
export function editionFile(path,edition=0){
  return edition===1||edition===2?path.replace(/^assets\//,'assets/'+finishes[edition]+'/'):path;
}
export function caseFile(item,edition=0){
  return item.case+(finishes[edition]||finishes[0])+'.webp';
}
