// The same narrow strip lights wrap around the PBR normals as the view changes.
// All calculations use view space, so rotating a tool moves its reflections.
export const steelLights = /* glsl */ `
  // Photograph the curved surface between two tall diffusion panels and
  // a black flag. The projected normal footprint broadens the strip lights
  // before sub-pixel knurling turns into isolated white highlights.
  vec3 Vmd=normalize(vViewPosition);
  float nv=clamp(abs(dot(Vmd,normal)),0.,1.);
  vec3 Rmd=reflect(-Vmd,normal);
  float contour=pow(1.-nv,2.4);
  float station=(vMapUv.x-.5)*uPlate.y+uPlate.x;
  vec3 dn=abs(dFdx(normal))+abs(dFdy(normal));
  float footprint=min(.45,length(dn)*.63);
  float broad=clamp(roughnessFactor*.56+.29*footprint,.073,.39);
  float across=Rmd.x+.37*Rmd.y+.21*station+.13*vViewPosition.y+uStudio*.54;
  float rise=Rmd.y-.265*Rmd.x+.09*vViewPosition.x;
  float front=.64+.36*Rmd.z;
  float fall=.59+.41*smoothstep(-.86,.86,rise);
  float primary=1.-smoothstep(.0,.54+broad,abs(across+.4));
  float key=1.-smoothstep(.009,.058+broad*.49+footprint*.68,abs(across+.58));
  float edgeBox=1.-smoothstep(.006,.078+broad*.68+footprint*.62,abs(across-.62));
  float flag=1.-smoothstep(.0,.27+broad*.26,abs(across-.155));
  float top=1.-smoothstep(.04,.44+footprint,abs(rise-.68));
  float fill=1.-smoothstep(.04,.5+broad,abs(across-.72));
  float rear=1.-smoothstep(.0,.25+footprint,abs(across-.956));
  float foil=1./(1.+footprint*4.8);
  vec3 cold=vec3(.83,.916,1.02);
  vec3 lit=mix(vec3(.014,.019,.027),vec3(.032,.039,.049),front);
  // Retain broad indirect returns but compress tiny, overbright impulses.
  vec3 pbr=max(vec3(.0),outgoingLight);
  lit+=pbr/(vec3(1.)+.58*pbr)*(.118+.06*(1.-footprint));
  lit+=cold*(primary*.89+.24*fill)*front*fall;
  lit+=vec3(1.05,1.03,1.)*top*(.19+.44*primary)*(.53+.47*front);
  lit*=1.-.81*flag;
  lit+=vec3(.96,.985,1.)*(3.7*key+2.34*edgeBox)*(.68+.32*fall)*front*foil;
  lit+=vec3(.39,.73,.92)*rear*(.28+contour*.14)*foil;
  lit+=mix(vec3(.97,.989,1.),cold,smoothstep(-.5,.4,normal.x))*contour*(.45+.32*front);
  float stripe=abs(vViewPosition.y+.24*vViewPosition.x-mix(-1.85,1.85,uSweep));
  float sweepOn=smoothstep(.03,.20,uSweep)*(1.-smoothstep(.82,.99,uSweep));
  lit+=sweepOn*vec3(.82,.94,1.)*(.22+.46*contour)*(1.-smoothstep(.02,.42,stripe));
  vec2 focusDelta=vViewPosition.xy-uMacro.xy;
  float hotspot=exp(-dot(focusDelta,focusDelta)*2.65)*uMacro.z;
  lit+=vec3(.14,.66,.85)*hotspot*(contour*.67+.019+key*.18);
  outgoingLight=lit;

`;
export const tweezerLights = /* glsl */ `
  // The arms have a convex satin face, a rolled edge and milled grip.
  // Local coordinates run the length of the actual geometry.
  vec3 Vmd=normalize(vViewPosition);
  vec3 Rmd=reflect(-Vmd,normal);
  float nv=clamp(abs(dot(Vmd,normal)),0.,1.);
  float x=vLightMapUv.x*2.-1.,y=(vLightMapUv.y-.5)/.485;
  float side=abs(y);
  float fw=max(.0001,fwidth(y));
  float edge=smoothstep(.84-fw,.979+fw,side);
  float blur=min(.48,length(abs(dFdx(normal))+abs(dFdy(normal)))*.68);
  float flag=Rmd.x+.46*Rmd.y+.42*uStudio+.19*x;
  float soft=Rmd.y-.32*Rmd.x+.26*uStudio;
  float across=.47*y+.55*x+.26*flag+.29*soft;
  float line=1.-smoothstep(.012,.14+blur,abs(flag+.42));
  float top=1.-smoothstep(.024,.31+blur,abs(soft-.65));
  float panel=1.-smoothstep(.014,.57,abs(across+.24));
  float roll=1.-smoothstep(.03,.525,abs(across-.686));
  float negativeArm=1.-smoothstep(.0,.56,abs(across-.18));
  float narrow=1.-smoothstep(.01,.173+blur*.32,abs(across+.32));
  vec3 pbr=max(vec3(0.),outgoingLight);
  float satin=.081+panel*.84+roll*.485+top*.091+narrow*.35;
  satin*=1.-.80*negativeArm;
  // Fine, continuous longitudinal fibres taper out at a distance.
  float brush=207.*y+.7*sin(4.*x);
  float filaments=sin(brush)*.009+sin(brush*1.93+.7)*.006;
  satin*=1.+filaments*(1.-smoothstep(.003,.012,fw));
  float reflected=.72*top+1.41*line+.54*(1.-smoothstep(.014,.225+blur,abs(flag-.51)));
  float returnLight=pow(1.-nv,2.57);
  float shinyArm=1.-smoothstep(.001,.036+fw,abs(side-.893));
  float body=mix(satin+.061*reflected,.039+reflected*(.75+.42*soft)/(1.+blur*3.),edge);
  body+=returnLight*.64+.38*shinyArm/(1.+8.*fw);
  vec3 lit=vec3(.867,.941,1.05)*body+pbr*.105/(vec3(1.)+.51*pbr);
  lit+=vec3(.14,.43,.58)*edge*.14*smoothstep(-.54,.8,soft);
  float sweep=1.-smoothstep(.02,.54,abs(vViewPosition.y+.27*vViewPosition.x-mix(-1.85,1.85,uSweep)));
  lit+=sweep*smoothstep(.04,.24,uSweep)*(1.-smoothstep(.78,.97,uSweep))*.235;
  outgoingLight=lit;

`;
// The broad faces have a directional satin finish. The second UV set follows
// the actual cross section so the brushed grain turns with the model.
export const satinLights = /* glsl */ `
  vec3 Vmd=normalize(vViewPosition);
  vec3 Rmd=reflect(-Vmd, normal);
  float lateral=vLightMapUv.y*2.-1.;
  float station=vLightMapUv.x;
  float grazing=1.-clamp(abs(dot(Vmd,normal)),0.,1.);
  float side=abs(lateral);
  float fw=max(.001,fwidth(lateral));
  float border=smoothstep(.70-fw,.87+fw,side);
  float head=1.-smoothstep(.20,.29,station);
  // Anisotropic brushing. Each spatial frequency fades before it can alias.
  float seed=lateral*236.+.61*sin(station*18.);
  float grain=(sin(seed)+.6*sin(seed*1.72+.57))*(1.-smoothstep(.002,.012,fw));
  // Long silver softboxes and a black flag running across the turned edge.
  float q=Rmd.x+.44*Rmd.y+.31*uStudio+.38*station-.23;
  float xi=Rmd.y-.34*Rmd.x+.14*uStudio;
  float satin=.48*lateral+.34*q+.79*station-.36+.61*xi;
  float band=1.-smoothstep(.006,.43,abs(satin+.083));
  float fill=1.-smoothstep(.012,.35,abs(satin-.74));
  float cold=1.-smoothstep(.03,.31,abs(q-.79));
  float card=1.-smoothstep(.04,.44,abs(q+.53));
  float white=1.-smoothstep(.012,.129,abs(q+.48));
  float kick=1.-smoothstep(.018,.19,abs(xi-.57));
  float silver=1.-smoothstep(.0,.13,abs(satin+.21));
  float facet=.021+.55*card+2.03*white+.63*kick+.113*fill+.94*pow(grazing,3.);
  vec3 base=vec3(.82,.89,.97)*(.026+band*.73+fill*.45+card*.047+kick*.08+silver*.39);
  // Allow the blade to carry a single broad reflection. Its polished
  // return and the sides of each flute keep their own specular lobes.
  float sweepPos=q*.44+.48*xi+.31*lateral+station*3.51-.01;
  float pool=1.-smoothstep(.007,.38,abs(sweepPos+.14));
  vec3 face=vec3(.86,.922,1.)*(.041+pool*.95+.11*fill+.043*card);
  base=mix(base,face,head);
  vec3 sheen=mix(base,vec3(.85,.94,1.)*facet,border);
  float polished=1.-smoothstep(.0,.06+fw,abs(side-.827));
  float bounce=1.-smoothstep(.015,.23+fw,abs(xi+.77));
  sheen+=vec3(.73,.88,1.)*(.47*pow(grazing,4.0)+.56*bounce*border);
  sheen+=vec3(.34,.79,1.)*cold*(.021+border*.47);
  sheen+=vec3(.92,.97,1.)*polished*(.045+.76*head+.21*card);
  sheen*=1.+grain*.011*(1.-border);
  vec3 lit=outgoingLight*.107/(1.+.46*max(outgoingLight,vec3(0.)))+sheen;
  float incident=1.-smoothstep(.01,.19,abs(vViewPosition.y+.24*vViewPosition.x-mix(-1.78,1.78,uSweep)));
  lit+=incident*smoothstep(.03,.20,uSweep)*(1.-smoothstep(.82,.99,uSweep))*vec3(.57,.73,.85)*(.27+.66*border);
  vec2 focusDelta=vViewPosition.xy-uMacro.xy;
  float hotspot=exp(-dot(focusDelta,focusDelta)*2.5)*uMacro.z;
  lit+=hotspot*vec3(.21,.60,.78)*(.02+.26*border+.06*white);
  float stamp=clamp(diffuseColor.r*1.53,.042,1.55);
  outgoingLight=lit*stamp;
`;
export const glassLights = /* glsl */ `
  vec2 diff=vViewPosition.xy-vec2(uMirrorX,uMirrorY);
  float d=dot(diff,vec2(.73,-.68))/max(.05,uMirrorScale);
  float f=.5+d*1.24+uStudio*.28;
  float band=1.-smoothstep(.032,.19,abs(f-.49));
  float soft=1.-smoothstep(.06,.41,abs(f-.49));
  vec3 silver=mix(vec3(.015,.021,.029),vec3(.46,.51,.58),smoothstep(.0,.52,f));
  silver+=vec3(.84,.9,1.)*soft*.68+vec3(1.69,1.76,1.81)*band;
  silver*=1.-smoothstep(.68,1.15,f)*.89;
  outgoingLight=.025*outgoingLight+silver;
`;
export const shellLights = /* glsl */ `
  // Finite photographic sources. A coordinate on the reflected sphere
  // picks up the card, while a second coordinate attenuates its far ends.
  vec3 Nmd=normalize(normal);
  vec3 Vmd=normalize(vViewPosition);
  vec3 Rmd=reflect(-Vmd,Nmd);
  float vn=clamp(dot(Nmd,Vmd),0.,1.);
  float edge=pow(1.-vn,2.4);
  float shoulder=min(.55,length(fwidth(Nmd))*.55);
  float across=Rmd.x+.26*Rmd.y+.28*uStudio+.068*vViewPosition.x;
  float rise=Rmd.y-.113*Rmd.x+.075*vViewPosition.y;
  float key=clamp(dot(Nmd,normalize(vec3(-.69,.75,.32))),0.,1.);
  float lid=clamp(dot(Nmd,normalize(vec3(.33,.86,.27))),0.,1.);
  float hot=1.-smoothstep(.012,.148+shoulder,abs(across+.557));
  float soft=1.-smoothstep(.045,.525+shoulder*.4,abs(across+.44));
  float side=1.-smoothstep(.0,.262+shoulder,abs(across-.827));
  float ceiling=1.-smoothstep(.055,.435+shoulder*.22,abs(rise-.85));
  float front=.69+.31*Rmd.z;
  float left=smoothstep(-1.28,.97,vViewPosition.x);
  float turn=pow(max(0.,1.-abs(across+.11)),3.);
  float fill=.165+.835*key;
  float glare=(1.34*hot+.46*side+.31*ceiling)*front/(1.+shoulder*2.7);
  float rim=edge*(.43+.75*left)/(1.+shoulder*1.6);
  float flap=1.-.72*turn;
  float ambient=1.;
  #ifdef USE_AOMAP
    ambient=mix(.29,1.,texture2D(aoMap,vAoMapUv).r);
  #endif
  vec3 pbr=max(vec3(.0),outgoingLight);
  float indirect=dot(pbr/(pbr+.76),vec3(.232,.683,.085));
  float falloff=.32+.68*left;
  float wing=exp2(-pow(abs(vViewPosition.x+.52*vViewPosition.y-.14+uStudio)*2.02,2.));
  float darkFlag=smoothstep(-.86,.75,vViewPosition.x);
  float blade=1.-smoothstep(.0,.16+shoulder,abs(rise-.85));
  float silk=1.-smoothstep(.03,.25+shoulder,abs(across+.24));
  float roll=exp2(-pow(abs(vViewPosition.x+.03*Rmd.y-.58+.46*uStudio)*3.2,2.));
  float bounce=exp2(-pow(abs(vViewPosition.x-.37)*1.48,2.));
  float c=.009+.042*indirect+.018*key+.034*lid+.19*soft*fill+.24*glare+rim*.245;
  float lateral=.016;
  #if PART == 1
    // Upholstery has a long, low sheen on the rounded seam, separate from
    // the harder metallic base and the brushed arms.
    float fold=exp2(-pow(abs(Rmd.x+.6*Rmd.y+.36)*2.02,2.));
    float pool=.18+.82*exp2(-pow(abs(vViewPosition.x-.23)*2.03,2.));
    c=.0032+.002*indirect+.0022*lid+.0031*key;
    c+=pool*(.036*fold+.006*ceiling+.013*soft)*(.34+.66*key);
    c+=.033*pow(key,4.)*falloff+.021*pow(lid,8.)*pool;
    c*=.52+.58*wing;
    c+=.008*blade*left;
    c+=rim*.48*(.41+.59*key);
    lateral=.003;
  #elif PART == 2
    c=.092+smoothstep(.58,.87,uUnveil)*(2.9+5.4*vn*vn);
    lateral=0.;
  #elif PART == 3
    float card=1.-smoothstep(.0,.54,abs(Nmd.x+.21*Nmd.y+.46+uStudio*.13));
    c=.009+.034*indirect+.048*lid+.13*soft*fill+.345*card*key+.086*glare+.26*rim;
    c*=.094+.11*darkFlag+1.4*roll;
    c+=.38*rim*left+.12*glare*roll+.13*key*soft*roll;
    c+=.32*pow(key,6.)*roll;
    c+=.097*bounce*lid+.27*max(0.,Nmd.y)*roll;
    lateral=.013;
  #elif PART == 4
    // Anodised links and hinges. Keep a dark return even when a frontal
    // plane is parallel to an emitter.
    c=(.009+.037*indirect+.073*lid+.08*key+.74*glare+.286*soft*front+.62*ceiling+.82*rim);
    c*=flap*(.36+.44*left+.47*bounce);
    c+=.56*blade+.78*pow(key,6.)+.36*rim+.37*hot*soft;
    c*=.4+.68*wing;
    c+=.64*max(0.,Nmd.y)*lid+.45*rim*left;
    lateral=.034;
  #elif PART == 5
    float wire=clamp(dot(Nmd,normalize(vec3(-.87,.29,.26))),0.,1.);
    c=.012+.067*wire+.038*edge+.022*indirect+.016*side;
    lateral=.004;
  #elif PART == 6
    c=(.021+.049*indirect+.17*lid+.083*key+.26*rim+.118*glare);
    c*=.43+.56*left+.48*bounce;
    c+=.116*pow(lid,3.)*roll+.029*turn+.24*rim;
    lateral=.012;
  #elif PART == 7
    c=.006+.007*lid+.016*indirect+.038*glare+.187*rim;
    lateral=.007;
  #else
    c*=.25+.46*key+.52*roll+.29*left;
    c+=.27*rim+.119*hot*fill+.24*blade*key;
  #endif
  // First a backlight catches the silhouette. Broad keys then expose the
  // full materials as the moving joints settle into their working pose.
  vec3 lit=vec3(.787,.905,1.067)*c*ambient;
  lit+=vec3(.21,.62,.97)*(side+.6*edge)*lateral*ambient;
  float phase=uUnveil;
  float keyOpen=smoothstep(.21,.81,phase);
  float faceOpen=smoothstep(.34,.92,phase);
  float backlight=smoothstep(.0,.28,phase)*(1.-smoothstep(.33,.86,phase));
  float rimTurn=exp2(-pow(abs(across-.51+.39*phase)*3.15,2.));
  float gleam=smoothstep(-.28,.19,-.7+2.56*phase+vViewPosition.x*.38+.31*Rmd.y);
  float lineLight=(pow(rim,2.)*.86+rimTurn*edge*.19+.016*glare)*ambient*gleam;
  #if PART == 1
    lineLight*=.22;
  #endif
  float gain=mix(keyOpen,faceOpen,.78-.64*key);
  outgoingLight=lit*gain+backlight*vec3(.35,.68,.94)*lineLight*.68;

`;
