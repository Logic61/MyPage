import * as THREE from 'three';
import type { SurfaceLibrary } from './materials';
import { markCourseEdges } from './course-edges';

type Finish =
  | 'bark'
  | 'soil'
  | 'limestone'
  | 'crag'
  | 'timber'
  | 'bronze'
  | 'glaze'
  | 'leaf'
  | 'paper'
  | 'silk'
  | 'plain';

function finishFor(name: string): Finish {
  if (/fissured bark/i.test(name)) return 'bark';
  if (name === 'Pine duff' || name === 'mountain-surface-ground') return 'soil';
  if (name === 'Amber lantern silk') return 'silk';
  if (name === 'Tea-coloured mulberry paper') return 'paper';
  if (/granite|cliff|masonry in cloud|mountain-surface-stone|outcrop/i.test(name)) return 'crag';
  if (/limestone|sandstone|schist|honed flag|dressed stone|darkstone|low relief|lantern stone/i.test(name))
    return 'limestone';
  if (/brass|bronze|burnished|ochre.*mould|gilt/i.test(name)) return 'bronze';
  if (/clay|kiln slip|clinker|glazed tile|barrel tile|celadon glaze|porcelain/i.test(name)) return 'glaze';
  if (/cedar|wood|timber|lacquer|joinery|elm|oxblood|torreya board edge/i.test(name)) return 'timber';
  if (/needle sprays|bamboo and understory|lotus waxy|botanical|canopy leaves|bank grasses/i.test(name))
    return 'leaf';
  return 'plain';
}

const skyShader = /* glsl */ `
  uniform sampler2D courtSky;
  float skySlice(vec2 p, float layer) {
    vec2 cell = vec2(mod(layer,8.), floor(layer/8.));
    return texture2D(courtSky,(cell+clamp(p,.002,.998))/vec2(8.,12.)).r;
  }
  float openSky(vec3 world) {
    vec2 p = (world.xz + vec2(16.,14.)) / 32.;
    float edge = min(min(p.x,p.y),min(1.-p.x,1.-p.y));
    float layer = clamp(world.y*8.-.5,0.,94.999);
    float sky = mix(skySlice(p,floor(layer)),skySlice(p,floor(layer)+1.),fract(layer));
    return mix(1.,sky,smoothstep(0.,.065,edge)*smoothstep(-.6,.12,world.y));
  }
`;

// These are *additional* slopes in a metre-based tangent frame. Preserve the
// authored UVs (including lettering), vertex pigments and existing normal maps.
const reliefShader = /* glsl */ `
  uniform sampler2D courtRelief;
  vec4 sampleGrain(vec3 p, vec3 n, out vec3 slope) {
    vec3 w = pow(abs(n), vec3(6.));
    w /= max(dot(w,vec3(1.)),.001);
    vec4 a = texture2D(courtRelief,vec2(p.z,p.y));
    vec4 b = texture2D(courtRelief,vec2(p.x,-p.z));
    vec4 c = texture2D(courtRelief,p.xy);
    vec2 u = a.rg-.5, v = b.rg-.5, t = c.rg-.5;
    slope = vec3(0.,u.y,u.x)*w.x + vec3(v.x,0.,-v.y)*w.y + vec3(t.x,t.y,0.)*w.z;
    slope -= n*dot(slope,n);
    return a*w.x+b*w.y+c*w.z;
  }
`;

function treatment(kind: Finish) {
  switch (kind) {
    case 'bark':
      return /* glsl */ `
      // Pine UVs come from Blender, maples carry the arc length of each limb.
      // Tangents follow the branch, including where the leader turns sideways.
      vec2 uvB=stampUV;
      #ifdef USE_MAP
        uvB.y=1.-uvB.y;
      #endif
      vec4 fissure=texture2D(courtRelief,uvB);
      vec3 eyeX=dFdx(-vViewPosition),eyeY=dFdy(-vViewPosition);
      vec2 bx=dFdx(uvB),by=dFdy(uvB);
      vec3 leftB=cross(eyeY,normal),rightB=cross(normal,eyeX);
      vec3 tb=leftB*bx.x+rightB*by.x,bb=leftB*bx.y+rightB*by.y;
      normal=normalize(normal+1.28*((fissure.r-.5)*tb*inversesqrt(max(dot(tb,tb),1.e-15))+
        (fissure.g-.5)*bb*inversesqrt(max(dot(bb,bb),1.e-15))));
      float pit=clamp(1.+1.86*(fissure.b-.5),.25,1.62);
      float damp=1.-smoothstep(.27,1.34,courtPos.y+.32*(fissure.b-.5));
      float blooms=texture2D(courtRelief,courtPos.xz*.39+courtPos.y*.31).b;
      float lichen=smoothstep(.51,.77,blooms+(fissure.b-.5)*.77)*(.23+.57*damp+.18*faceN.y);
      diffuseColor.rgb*=vec3(1.13,1.08,1.04)*pit*(1.-damp*.24);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.106,.128,.057)*pit,lichen);
      roughnessFactor=clamp(.86+.68*(fissure.a-.50)+.11*(.53-fissure.b)-damp*.16,.46,1.);
    `;
    case 'soil':
      return /* glsl */ `
      vec4 earth=texture2D(courtRelief,courtPos.xz*1.67);
      float dry=texture2D(courtRelief,(courtPos.xz+.3)*.43).b;
      diffuseColor.rgb*=mix(vec3(.51,.49,.39),vec3(.84,.76,.51),smoothstep(.35,.63,dry))*(.34+1.28*earth.b);
      normal=normalize(normal+mat3(viewMatrix)*vec3(earth.r-.5,0.,earth.g-.5)*.71);
      roughnessFactor=.9;
    `;
    case 'silk':
      return /* glsl */ `
      // Horizontal bindings on the stretched silk, broad glow under the cap.
      float height=stampUV.y;
      float cap=pow(abs(height*2.-1.),1.45);
      float rib=abs(fract(stampUV.x*12.+.5)-.5);
      float wicker=smoothstep(.007,.08,rib);
      float weave=texture2D(courtRelief,stampUV*vec2(1.6,.32)).b-.5;
      float fold=sin(height*144.)*.095*clamp(1.-fwidth(height)*34.,0.,1.);
      float lamp=(1.-.68*cap)*(.66+.34*wicker)*(1.+fold+.52*weave);
      diffuseColor.rgb*=vec3(.79,.54,.37)*lamp;
      totalEmissiveRadiance*=vec3(1.32,.76,.43)*lamp;
      roughnessFactor=.89;
    `;
    case 'paper':
      return /* glsl */ `
      // Light through the actual reed lattice is warmer towards the frame.
      vec2 pane=vec2(abs(courtPos.x)-2.355,courtPos.y-3.28);
      vec2 d=abs(pane);
      float stile=min(d.x,min(abs(d.x-.17),abs(d.x-.35)));
      float rail=min(abs(pane.y+.08),min(abs(d.y-.73),abs(d.y-.57)));
      float opening=min(min(stile,rail),min(.55-d.x,.92-d.y));
      float falloff=(.56+.44*smoothstep(.008,.067,opening))*(1.-.33*dot(d,d));
      float fibres=texture2D(courtRelief,pane*vec2(1.6,.45)).b-.5;
      diffuseColor.rgb*=falloff*vec3(.92,.82,.73)*(.98+fibres*.83);
      totalEmissiveRadiance*=falloff;
    `;
    case 'limestone':
      return /* glsl */ `
      vec3 slope;
      vec4 grain = sampleGrain(courtPos*.64,faceN,slope);
      vec2 q = vec2(courtPos.x+.63*courtPos.z,courtPos.z-.63*courtPos.x)+courtPos.y;
      float clouds = texture2D(courtRelief,q*.159).b-.5;
      float fleck = grain.b-.5;
      float seam = 1.-smoothstep(.298,.304,courtPos.y);
      float patina = smoothstep(.035,.26,clouds-fleck*.38);
      diffuseColor.rgb *= vec3(.72,.74,.77)*clamp(1.+fleck*1.1+clouds*.74,.38,1.51);
      diffuseColor.rgb *= mix(vec3(1.),vec3(.58,.67,.60),patina);
      diffuseColor.rgb *= 1.-seam*.24;
      roughnessFactor = clamp(.51+(grain.a-.5)*1.55+fleck*.57-.19*patina,.23,.87);
      normal = normalize(normal + mat3(viewMatrix)*slope*.95);
      // Shallow rain staining at the stair returns and the foot of each riser.
      if(courtPos.z< -4.98 && courtPos.z> -6.63 && abs(courtPos.x)<2.5 && courtPos.y<.952){
        float cheek=smoothstep(1.46,2.30,abs(courtPos.x)+fleck*.21);
        float vertical=1.-abs(faceN.y);
        float joints=abs(fract((courtPos.y-.30)/.16+.5)-.5);
        float dirt=clamp((.29*cheek+.17*vertical+.24*vertical*(1.-smoothstep(.01,.26,joints)))*(1.+fleck*1.4),0.,.68);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.53,.38),dirt);
        roughnessFactor=clamp(roughnessFactor + dirt*.34 - (1.-cheek)*.09,.25,.9);
      }
      // Compact grey-green mineral deposits in the splash zone. The lip
      // stays paler where visitors sit and polish the upper edges.
      vec2 shore=abs(courtPos.xz-vec2(0.,4.755))-vec2(2.26,2.115);
      float waterEdge=max(shore.x,shore.y);
      if(waterEdge>-.06 && waterEdge<.27 && courtPos.y<.49){
        float tide=1.-smoothstep(.279,.45,courtPos.y+fleck*.065+clouds*.073);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.28,.435,.35),tide);
        roughnessFactor*=1.-.33*tide;
        float rim=min(abs(waterEdge+.022),abs(waterEdge-.206));
        diffuseColor.rgb*=1.+.17*(1.-smoothstep(.002,.018,rim+fleck*.012));
      }
      if(courtPos.z< -5.40 && courtPos.z> -6.61 && abs(courtPos.x)<2.29 && courtPos.y<.95){
        float t=(courtPos.z+6.514)/.36;
        float toLip=abs(t-floor(t+.5))*.36;
        float topWear=1.-smoothstep(.004,.061,toLip+fleck*.036+clouds*.025);
        float nick=smoothstep(.07,.27,clouds*.57-fleck)*(1.-smoothstep(.001,.014,toLip));
        diffuseColor.rgb*=(1.+.24*topWear-.49*nick)*(1.-.12*(1.-abs(faceN.y)));
        roughnessFactor=clamp(roughnessFactor-.12*topWear+.34*nick,.25,.91);
        normal=normalize(normal+mat3(viewMatrix)*(slope*nick*1.5+vec3(0.,0.,.18*topWear*max(0.,faceN.y))));
      }
      if(abs(courtPos.y-.94)<.014){
        float foot=distance(vec2(abs(courtPos.x),courtPos.z),vec2(4.44,-7.04));
        diffuseColor.rgb*=.36+.64*smoothstep(.19,.45,foot);
      }
    `;
    case 'crag':
      return /* glsl */ `
      vec3 slope;
      vec4 grain = sampleGrain(courtPos*.34,faceN,slope);
      float moss = smoothstep(.25,.8,faceN.y+grain.b-.56);
      diffuseColor.rgb *= mix(vec3(.59,.66,.73),vec3(.32,.48,.17),moss)*(.24+grain.b*1.39);
      normal = normalize(normal+mat3(viewMatrix)*slope*2.3);
      roughnessFactor=clamp(grain.a+.24,.44,.97);
    `;
    case 'timber':
      return /* glsl */ `
      vec3 slope;
      vec4 grain = sampleGrain(courtPos*vec3(.58,.81,.58),faceN,slope);
      diffuseColor.rgb *= vec3(.78,.68,.63)*clamp(.34+grain.b*1.26,.37,1.37);
      roughnessFactor=clamp(roughnessFactor*.67+(grain.a-.5)*1.34,.24,.84);
      normal=normalize(normal+mat3(viewMatrix)*slope*.66);
      // End grain darkens where the feet of the wing columns meet stone.
      float postX=abs(abs(courtPos.x)-7.20);
      float postZ=min(min(abs(courtPos.z-.52),abs(courtPos.z+4.22)),abs(courtPos.z+5.73));
      if(max(postX,postZ)<.113 && courtPos.y>.416 && courtPos.y<2.93){
        float rim=1.-smoothstep(.002,.013,.085-min(postX,postZ));
        float water=1.-smoothstep(.42,.85,courtPos.y+.19*(grain.b-.50));
        vec3 poreDirection=vec3((courtPos.x+courtPos.z)*2.83,courtPos.y*.27,0.);
        float longGrain=texture2D(courtRelief,poreDirection.xy).b-.5;
        diffuseColor.rgb*=vec3(1.36,1.17,1.08)*clamp(1.+longGrain*1.49,.54,1.45);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.45,.39),water)*(1.+.23*rim);
        roughnessFactor=clamp(roughnessFactor-.12*rim+.12*water,.29,.85);
      }
      // Both shutter fields lie just behind the bronze plate, in the rabbet.
      if(abs(courtPos.z+7.994)<.047 && abs(courtPos.y-1.93)<.435){
        vec2 panel=vec2(abs(courtPos.x)-2.355,courtPos.y-1.93);
        float edge=min(.553-abs(panel.x),.337-abs(panel.y));
        if(edge>=-.012){
          float occlusion=.41+.59*smoothstep(.187,.273,length(panel+vec2(-.014,.023)));
          float pores=texture2D(courtRelief,panel*vec2(2.73,.31)).b-.5;
          diffuseColor.rgb*=vec3(.80,.65,.53)*occlusion*(.51+.49*smoothstep(0.,.051,edge))*(1.+pores*1.33);
          roughnessFactor=clamp(.37+pores*.6,.23,.67);
        }
      }
    `;
    case 'glaze':
      return /* glsl */ `
      float patina=texture2D(courtRelief,(courtPos.xz+courtPos.y)*.67).b-.5;
      diffuseColor.rgb *= vec3(.72,.83,.94)*(1.+patina*.92);
      roughnessFactor=clamp(roughnessFactor*.69+patina*.48,.17,.58);
    `;
    case 'bronze':
      return /* glsl */ `
      float patina=texture2D(courtRelief,(courtPos.xy+courtPos.z)*1.5).b-.5;
      diffuseColor.rgb*=mix(vec3(1.18,1.06,.93),vec3(.47,.64,.54),smoothstep(.0,.27,patina));
      roughnessFactor=clamp(.34+patina*.67,.19,.62);
    `;
    default:
      return '';
  }
}

// One linear atlas contains the scanned stroke and its two bevel slopes.
// Derive the frame from the actual UV gradient, including mirrored cloud tails.
function inlay(kind: 'beam' | 'bronze' | 'threshold') {
  const projection = {
    beam: 'vec2 mark=vec2(stampUV.x,(5.-stampUV.y)/6.);',
    bronze: 'vec2 mark=stampUV;',
    threshold: `
      vec2 q=(stampUV-.5)*vec2(2.54,3.50);
      bool edge=abs(q.y)>1.25;
      vec2 mark=vec2(q.x/2.45+.5,(.5-q.y/2.45)*2./3.);
      if(edge) mark=vec2(q.x*.91,(4.5+(abs(q.y)-1.5)/.30)/6.);
    `,
  }[kind];
  const finish = {
    beam: `
      float gilt=inkCoverage*clamp(.79+1.5*(grainValue-.95),.52,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb*grainValue,vec3(.62,.326,.108),gilt);
      roughnessFactor=mix(.69,.45,gilt);
      metalnessFactor=.36*gilt;
    `,
    bronze: `
      if(stampUV.y>.835 && inkCoverage<.46) discard;
      float rubbed=clamp((grainValue-.82)*5.4,.46,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb*.76,vec3(.75,.415,.13),inkCoverage*rubbed);
      roughnessFactor=mix(roughnessFactor,.31,inkCoverage);
      metalnessFactor=mix(metalnessFactor,.59,inkCoverage);
    `,
    threshold: `
      if(edge && abs(abs(q.y)-1.5)>.14) inkCoverage=0.;
      diffuseColor.rgb*=mix(vec3(.94,.98,1.),vec3(.24,.32,.31),inkCoverage*.88);
      roughnessFactor=mix(roughnessFactor,.42,inkCoverage);
    `,
  }[kind];
  return /* glsl */ `
    ${projection}
    vec3 engraved=texture2D(yunlei,mark).rgb;
    float inkCoverage=clamp((engraved.b-.085)*1.2,0.,1.);
    vec3 d1=dFdx(-vViewPosition),d2=dFdy(-vViewPosition);
    vec2 st1=dFdx(mark),st2=dFdy(mark);
    vec3 t1=cross(d2,normal),t2=cross(normal,d1);
    vec3 T=t1*st1.x+t2*st2.x, B=t1*st1.y+t2*st2.y;
    vec2 lift=engraved.rg-.5;
    float strength=${kind === 'threshold' ? '-.77' : '.68'};
    ${kind === 'threshold' ? 'if(edge && abs(abs(q.y)-1.5)>.14) strength=0.;' : ''}
    normal=normalize(normal+strength*(T*lift.x*inversesqrt(max(1.e-15,dot(T,T)))+
                                     B*lift.y*inversesqrt(max(1.e-15,dot(B,B)))));
    float grainValue=clamp(.86+texture2D(courtRelief,(courtPos.xy+courtPos.z)*1.7).b*.25,.83,1.);
    ${finish}
  `;
}

/** One shared light field for the Blender kit, live joinery and movable props. */
export function dressCourt(scene: THREE.Scene, base: string, baked: boolean, library: SurfaceLibrary) {
  let disposed = false;
  const textures = new Set<THREE.Texture>();
  const jobs: Promise<void>[] = [];
  function load(file: string, tiled = true, enabled = true) {
    const stamp = file === 'yunlei';
    const tex = new THREE.DataTexture(
      new Uint8Array(tiled ? [128, 128, stamp ? 0 : 128, 128] : [255, 255, 255, 255]),
      1,
      1,
    );
    tex.needsUpdate = true;
    textures.add(tex);
    const view: THREE.IUniform<THREE.Texture> = { value: tex };
    if (enabled)
      jobs.push(
        library.print(base + '/world/' + file + '.webp', tiled && !stamp)
          .then((image) => {
            if (disposed) {
              image.dispose();
              return;
            }
            if (tiled) {
              image.wrapS = THREE.RepeatWrapping;
              if (stamp) image.flipY = false;
              else image.wrapT = THREE.RepeatWrapping;
              image.anisotropy = 4;
            } else {
              image.flipY = false;
              image.generateMipmaps = false;
              image.minFilter = THREE.LinearFilter;
            }
            textures.add(image);
            view.value = image;
          })
          .catch(() => {
            /* Keep a neutral slope or an open sky. */
          }),
      );
    return view;
  }
  const yunlei = load('yunlei');
  const sky = load('court-skylight', false, baked);
  const contacts = load('work-surfaces', false, baked);
  const relief = {
    bark: load('relief-bark'),
    limestone: load('relief-limestone'),
    timber: load('relief-timber'),
    crag: load('relief-crag'),
  };
  const seen = new Set<THREE.Material>();
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const m = object.material;
    if (!(m instanceof THREE.MeshStandardMaterial) || m.transparent) return;
    const floor = /^(Honed warm mountain limestone|Oiled, quarter-sawn veranda timber)$/.test(m.name);
    if (floor) markCourseEdges(object);
    if (seen.has(m)) return;
    seen.add(m);
    const kind = finishFor(m.name);
    const stamp =
      m.name === 'Mineral-pigment crane painting'
        ? 'beam'
        : m.name === 'Bronze bell and lotus frets'
          ? 'bronze'
          : m.name === 'Yunlei limestone threshold'
            ? 'threshold'
            : null;
    // The four rectangular fills are indoor light from the study openings.
    // Don't evaluate their LTC integrals through roofs or on the outer garden.
    const exterior =
      kind === 'leaf' ||
      kind === 'crag' ||
      kind === 'bark' ||
      kind === 'soil' ||
      /maple|pine |glazed tile|barrel tile|pan tile|clinker|soffit|pantiles|cliff/i.test(m.name);
    const lotusLeaf = m.name === 'Lotus waxy folded blades';
    const lotusPetal = m.name === 'Botanical silk and seed' && object instanceof THREE.InstancedMesh;
    const withUV = stamp || kind === 'silk' || kind === 'bark' || lotusLeaf || lotusPetal;
    const botany = lotusLeaf
      ? /* glsl */ `
        vec2 leaf=vec2(stampUV.x-.5,stampUV.y-.5);
        float radius=length(leaf);
        float theta=atan(leaf.y,leaf.x);
        float line=abs(fract(theta*2.546479+.5)-.5)*radius;
        float blur=fwidth(radius);
        float vein=(1.-smoothstep(.001,.005+blur,line))*(1.-smoothstep(.007,.027,blur));
        float cup=smoothstep(.005,.21,radius);
        diffuseColor.rgb*=mix(vec3(.73,.77,.64),vec3(.85,.98,.91),cup)*(1.+vein*.32);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.12,1.01,.66),smoothstep(.397,.466,radius));
        roughnessFactor=.481+.073*vein+.09*cup;
    `
      : lotusPetal
        ? /* glsl */ `
        // The seed head and stems share this material with the folded petals.
        if(diffuseColor.r>.41 && diffuseColor.b>.13 && diffuseColor.b>.68*diffuseColor.g) {
          float s=2.*stampUV.x-1., h=1.-stampUV.y;
          float striae=pow(.5+.5*cos(s*28.+1.8*h),6.)*(1.-smoothstep(.015,.099,fwidth(s)));
          float blush=smoothstep(.4,1.,h)*.42+.22*striae;
          diffuseColor.rgb*=mix(vec3(1.,.955,.91),vec3(1.06,.42,.64),blush);
          roughnessFactor=.59;
        }
    `
        : '';
    const floorFinish = !floor
      ? ''
      : /* glsl */ `
      vec2 sideDist=min(rimDist.xz,rimDist.yw);
      float nearest=min(sideDist.x,sideDist.y);
      float soft=min(fwidth(nearest)*.55,.035);
      float pore=grain.b-.5;
      float joint=1.-smoothstep(.001,.012+soft,nearest+pore*.009);
      float damp=1.-smoothstep(.002,.047+soft,nearest+pore*.042);
      float burnish=(1.-smoothstep(.006,.025+soft,nearest))*(1.-joint);
      diffuseColor.rgb*=(1.-joint*.5-damp*.11+burnish*.20);
      roughnessFactor=clamp(roughnessFactor+.12*joint-.092*burnish,.26,.9);
      ${
        kind === 'timber'
          ? `
        // Nail heads are recessed at the ends of the long floorboards.
        vec2 span=rimDist.xz+rimDist.yw;
        float endDist=span.x>span.y?sideDist.x:sideDist.y;
        float widthDist=span.x>span.y?sideDist.y:sideDist.x;
        float endGrain=1.-smoothstep(.004,.061,endDist+pore*.057);
        diffuseColor.rgb*=1.-.24*endGrain;
        float pin=length(vec2(endDist-.047,widthDist-.043));
        float fringe=min(.015,fwidth(pin));
        float plug=(1.-smoothstep(.004,.008+fringe,pin))*(1.-smoothstep(.006,.015,fringe));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.046,.023,.013),.63*plug);
      `
          : `
        float erosion=(1.-smoothstep(.001,.019+soft,nearest))*smoothstep(.07,.255,pore+.36*clouds);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.51,.56,.42),erosion);
        normal=normalize(normal+mat3(viewMatrix)*slope*erosion*2.75);
      `
      }
    `;
    const treatmentCode = treatment(kind) + floorFinish + (stamp ? '{' + inlay(stamp) + '}' : '');
    const onDesk = /^(Reed-green figured silk|Figured honey elm)$/.test(m.name);
    const inscription = /^(摘星留云|留云阁|Mineral-pigment crane painting)$/.test(m.name || object.name);
    const original = m.onBeforeCompile,
      key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      original.call(m, shader, renderer);
      if (exterior)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_begin>',
          '#undef RE_Direct_RectArea\n#include <lights_fragment_begin>',
        );
      shader.uniforms.courtSky = sky;
      if (stamp) shader.uniforms.yunlei = yunlei;
      if (onDesk) shader.uniforms.deskContacts = contacts;
      if (treatmentCode)
        shader.uniforms.courtRelief =
          kind === 'timber' || kind === 'silk' || kind === 'paper'
            ? relief.timber
            : kind === 'bark' || kind === 'soil'
              ? relief.bark
              : kind === 'crag'
                ? relief.crag
                : relief.limestone;
      shader.vertexShader =
        (floor ? 'attribute vec4 courseEdge; varying vec4 rimDist;\n' : '') +
        (withUV ? 'varying vec2 stampUV;\n' : '') +
        'varying vec3 courtPos;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec4 courtLocal=vec4(transformed,1.);
        #ifdef USE_BATCHING
          courtLocal=batchingMatrix*courtLocal;
        #endif
        #ifdef USE_INSTANCING
          courtLocal=instanceMatrix*courtLocal;
        #endif
        courtPos=(modelMatrix*courtLocal).xyz;
        ${withUV ? 'stampUV=uv;' : ''}
        ${floor ? 'rimDist=courseEdge;' : ''}
      `,
        );
      shader.fragmentShader =
        (floor ? 'varying vec4 rimDist;\n' : '') +
        (stamp ? 'uniform sampler2D yunlei;\n' : '') +
        (withUV ? 'varying vec2 stampUV;\n' : '') +
        'varying vec3 courtPos;\n' +
        (onDesk ? 'uniform sampler2D deskContacts;\n' : '') +
        skyShader +
        (treatmentCode ? reliefShader : '') +
        shader.fragmentShader
          .replace(
            '#include <lights_physical_fragment>',
            `
          vec3 faceN=inverseTransformDirection(normal,viewMatrix);
          ${treatmentCode}
          ${botany}
          #include <lights_physical_fragment>
        `,
          )
          .replace(
            '#include <aomap_fragment>',
            `
          #include <aomap_fragment>
          float skyAccess=openSky(courtPos+faceN*.148);
          reflectedLight.indirectDiffuse*=mix(vec3(.32,.26,.235),vec3(1.),skyAccess);
          reflectedLight.indirectSpecular*=.36+.64*skyAccess;
          // Warm bounce off the sunlit forecourt, attenuated behind the lintels.
          float porch = smoothstep(-10.6,-8.55,courtPos.z)*(1.-smoothstep(-6.3,-4.8,courtPos.z));
          float entry = 1.-smoothstep(.72,1.85,abs(courtPos.z-13.42));
          float eaves = (porch+entry)*smoothstep(2.35,3.65,courtPos.y);
          float sunWash=1.;
          #if NUM_DIR_LIGHTS > 0
            sunWash=clamp(directionalLights[0].color.r*.25, .13, 1.);
          #endif
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.29,.202,.133)*eaves*(.65-.32*faceN.y)*sunWash;
          ${kind === 'timber' ? 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.145,.087,.054)*(1.-skyAccess)*(.24+.76*sunWash);' : ''}
          ${inscription ? 'reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.72,.57,.42);' : ''}
          ${
            onDesk
              ? `
            vec2 local=vec2(0.);
            float layer=-1.;
            if(abs(courtPos.y-1.7385)<.0015) {
              local=(courtPos.xz+vec2(1.25,10.7275))/vec2(2.50,.975); layer=0.;
            } else if(abs(courtPos.y-1.089)<.0015) {
              local=(courtPos.xz-vec2(7.59,-2.765))/vec2(1.,2.23); layer=1.;
            } else if(abs(courtPos.y-1.469)<.0015) {
              local=(courtPos.xz-vec2(8.14,-2.695))/vec2(.48,2.09); layer=2.;
            }
            if(layer>=0. && all(lessThan(abs(local-.5),vec2(.5)))) {
              float shade=texture2D(deskContacts,vec2(local.x,(local.y+layer)/3.)).r;
              reflectedLight.indirectDiffuse*=shade;
              reflectedLight.directDiffuse*=shade;
              reflectedLight.directSpecular*=shade;
              reflectedLight.indirectSpecular*=shade;
            }
          `
              : ''
          }
          ${
            kind === 'leaf'
              ? `
            #if NUM_DIR_LIGHTS > 0
              vec3 throughLeaf=inverseTransformDirection(directionalLights[0].direction,viewMatrix);
              float backlight=pow(max(0.,dot(normalize(courtPos-cameraPosition),throughLeaf)),3.);
              reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*.215*(.18+.62*backlight)*skyAccess;
            #endif
          `
              : ''
          }
        `,
          );
    };
    m.customProgramCacheKey = () =>
      key +
      '-court-light-' +
      kind +
      '-' +
      onDesk +
      '-' +
      inscription +
      '-' +
      stamp +
      '-' +
      exterior +
      '-' +
      floor +
      '-' +
      lotusLeaf +
      '-' +
      lotusPetal;
  });
  return {
    ready: Promise.all(jobs),
    dispose() {
      disposed = true;
      for (const map of textures) map.dispose();
    },
  };
}
