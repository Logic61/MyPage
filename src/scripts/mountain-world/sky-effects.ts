import * as THREE from 'three';
import type { lightAt } from './celestial-cycle';

// Keep all three paintings in linear HDR, including the dim blue values
// between the stars. The final ACES pass also serves the reflected pond.
const common = /* glsl */ `
  varying vec3 vToSky;
  uniform vec3 toMoon, toSun, cloudLight;
  uniform float night, dawn, dusk, phase, windTime, overcast, distanceHaze;
  uniform sampler2D densityField;
  float vapour(vec3 ray) {
    // Three projections keep the wind field from flattening to stripes at grazing angles.
    vec3 weights=ray*ray;
    weights*=weights;
    vec3 q=ray*vec3(1.21,2.71,1.06)+vec3(-.003,.00063,.0017)*windTime;
    vec3 wisp=vec3(texture2D(densityField,q.zy).a,texture2D(densityField,q.xz).a,
      texture2D(densityField,q.xy).a);
    return smoothstep(.11,.95,dot(weights,wisp)/dot(weights,vec3(1.)));
  }
`;

const skyWash = /* glsl */ `
  vec3 ray=normalize(vToSky);
  float height=smoothstep(.15,.86,ray.y);
  float horizon=1.-smoothstep(.24,.65,ray.y);
  float warm=dawn+dusk;
  float veil=vapour(ray);
  float sunD=length(ray-toSun);
  float sunset=exp(-sunD*2.3);
  vec3 rose=mix(vec3(1.17,.63,.43),vec3(.91,.376,.22),dusk);
  vec3 lavender=mix(vec3(.19,.327,.566),vec3(.173,.171,.407),dusk);
  vec3 daySky=mix(diffuseColor.rgb,mix(lavender,rose,horizon*(.76+.24*veil)),warm);
  vec3 blueHour=mix(vec3(.056,.104,.202),vec3(.004,.009,.028),pow(height,.57));
  blueHour+=vec3(.008,.014,.032)*(1.-height)*veil;
  diffuseColor.rgb=mix(daySky,blueHour,night);
  // Below the foot of the painting, looking between two bridge posts
  // reveals a deeper cloud bank through the gaps in the two moving meshes.
  if(ray.y<-.15) {
    vec2 floorUV=ray.xz*.43/(.25-ray.y)+cameraPosition.xz/212.;
    vec2 drift=windTime*vec2(-.0009,.00033);
    float low=texture2D(densityField,floorUV+drift).a;
    float ripples=texture2D(densityField,floorUV*2.71+drift*1.76+.061*low).a;
    float foam=smoothstep(.21,.79,.57*low+.32*ripples+.11*veil);
    vec3 hollow=mix(vec3(.164,.265,.391),vec3(.016,.042,.083),night);
    vec3 bank=mix(hollow,cloudLight*1.19,foam);
    diffuseColor.rgb=mix(diffuseColor.rgb,bank,smoothstep(.15,.43,-ray.y)*.85);
  }
  // The focus of a low sun falls on drifting haze and the tops of the distant crags.
  float sunStrength=1.-smoothstep(.40,.66,night);
  diffuseColor.rgb+=vec3(1.,.58,.238)*sunStrength*
    (sunset*(.19+warm*.79)*(.71+veil*.58)+.39*exp(-sunD*11.));
  diffuseColor.rgb+=vec3(5.8,3.87,1.84)*sunStrength*(1.-smoothstep(.022,.024,sunD));
  if(night>.58) {
    float moonD=length(ray-toMoon);
    float full=.5-.5*cos(phase);
    float strength=smoothstep(.58,.92,night)*smoothstep(.0005,.028,full);
    float light=(.09+.64*full)*exp(-moonD*14.)+.066*exp(-moonD*4.);
    diffuseColor.rgb+=strength*vec3(.63,.85,1.)*light*(.81+veil*.27);
    float radius=.041;
    float edge=max(.00022,fwidth(moonD)*.55);
    if(moonD<radius+edge) {
      vec3 right=normalize(cross(toMoon,vec3(0.,1.,0.)));
      vec3 up=cross(right,toMoon);
      vec2 p=vec2(dot(ray,right),dot(ray,up))/radius;
      float z=sqrt(max(0.,1.-dot(p,p)));
      // A three-dimensional terminator, including the fine points of the crescent.
      float incidence=dot(vec3(p,z),vec3(sin(phase)*.946,-sin(phase)*.324,-cos(phase)));
      float sunlight=smoothstep(-.04,.043,incidence)*(.64+.36*max(0.,incidence));
      float grain=texture2D(densityField,p*.93+vec2(.21,.8)).a;
      float basin=texture2D(densityField,p*.193+.51).a;
      float stone=.99-.29*smoothstep(.37,.56,basin+grain*.175)+grain*.115;
      vec3 disc=stone*(vec3(.046,.084,.15)*(1.-full)+sunlight*vec3(2.8,2.63,2.03));
      float shape=1.-smoothstep(radius-edge,radius+edge,moonD);
      diffuseColor.rgb=mix(diffuseColor.rgb,disc,shape*strength*(1.-.12*veil));
    }
    // A visitor looking up from the pool may catch a meteor travelling
    // below the Dipper. The same motion clock freezes while reading.
    float flight=mod(windTime+164.,183.);
    if(night>.86 && flight<1.05) {
      vec3 start=normalize(vec3(.21,.78,-1.));
      vec3 end=normalize(vec3(.78,.41,-1.));
      vec3 head=normalize(mix(start,end,flight));
      vec3 pole=normalize(cross(start,end));
      float tail=dot(cross(head,pole),ray);
      float across=abs(dot(pole,ray));
      float fade=smoothstep(0.,.18,flight)*(1.-smoothstep(.66,1.05,flight));
      float streak=(1.-smoothstep(.0,.155,tail))*smoothstep(-.002,.002,tail);
      float fire=streak*exp(-across*620.)+1.18*exp(-length(head-ray)*337.);
      diffuseColor.rgb+=vec3(.81,.89,1.)*fire*fade*max(0.,dot(ray,head));
    }
  }
`;

const ridgeWash = /* glsl */ `
  vec3 ray=normalize(vToSky);
  vec3 pigment=diffuseColor.rgb;
  float luma=dot(pigment,vec3(.2126,.7152,.0722));
  float v=vMapUv.y;
  // Above the distant passes the pale paper is sky. Keep dark needles,
  // ochre rock and the tall western spine in front of the celestial dome.
  // Never key the open sky from the WebP's chroma: quantization blocks
  // appear in the paper if small colour differences are turned into opacity.
  float west=(1.-smoothstep(.045,.111,abs(vMapUv.x-.24)))*(1.-smoothstep(.73,.80,v));
  float east=(1.-smoothstep(.051,.102,abs(vMapUv.x-.841)))*(1.-smoothstep(.605,.66,v));
  float crest=max(west,east)*(1.-smoothstep(.235,.76,luma));
  float sky=smoothstep(.501,.673,v)*(1.-crest);
  float valley=1.-smoothstep(.08,.45,v);
  float mist=vapour(ray);
  float sunD=length(ray-toSun);
  float copper=smoothstep(.082,.35,pigment.r-pigment.b)*(1.-smoothstep(.54,.74,luma));
  float lift=smoothstep(.35,.80,luma);
  float twilight=dawn+dusk;
  vec3 umber=mix(vec3(.183,.245,.354),vec3(.188,.154,.266),dusk);
  vec3 rose=mix(vec3(1.04,.666,.472),vec3(1.19,.481,.284),dusk);
  vec3 warm=mix(umber*luma*1.5,rose*(.55+.67*luma),lift);
  warm+=vec3(1.,.427,.142)*copper*luma*(.84+.6*exp(-sunD*2.5));
  vec3 jade=mix(pigment,warm,twilight);
  vec3 ink=vec3(.016,.056,.105)*luma+vec3(.057,.078,.141)*lift;
  ink+=copper*vec3(.097,.147,.22)*luma;
  vec3 mountains=mix(jade,ink,night);
  float scattered=mix(.04,.12,twilight)*exp(-sunD*1.7)+.36*exp(-sunD*6.);
  mountains+=vec3(1.,.49,.174)*scattered*(1.-night)*(.32+.68*lift);
  // Spare bands of pale mist separate the foothills from the mountain wall.
  float band=1.-smoothstep(.013,.105,abs(ray.y-.086+.042*mist));
  mountains=mix(mountains,cloudLight,(.18*band+.23*valley)*mist);
  diffuseColor.rgb=mountains;
  diffuseColor.a*=1.-sky*(.41+.59*max(night,twilight));
`;

const canopyWash = /* glsl */ `
  vec3 ray=normalize(vToSky);
  float clouds=smoothstep(.385,.89,diffuseColor.r);
  float twilight=dawn+dusk;
  float rim=exp(-length(ray-toSun)*2.);
  vec3 ember=mix(vec3(.21,.21,.423),vec3(.86,.422,.298),clouds);
  vec3 warm=mix(diffuseColor.rgb,ember,twilight*.81);
  warm+=vec3(.85,.475,.26)*rim*clouds;
  diffuseColor.rgb=mix(warm,vec3(.023,.048,.095)*(.43+.75*clouds),night);
  diffuseColor.a*=mix(1.,.36*clouds+.08,night)*(1.-twilight*.38);
`;

/**
 * The dipper spans its measured arc. Set the meridian for the view above
 * the hall. Other specks are a loose stipple, not a navigation catalogue.
 */
function northernSky(radius: number) {
  const positions: number[] = [], flux: number[] = [];
  const add = (x: number, y: number, z: number, power: number) => {
    positions.push(x * radius, y * radius, z * radius);
    flux.push(power);
  };
  let seed = 38467;
  function random() {
    seed = Math.imul(seed, 16807) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 2900; i++) {
    const a = random() * Math.PI * 2, y = .12 + random() * .88;
    const r = Math.sqrt(1 - y * y);
    add(r * Math.sin(a), y, r * Math.cos(a), .11 + .77 * random() ** 4);
  }
  // Right ascension in hours, declination in degrees. See the notes on the sky.
  const latitude = THREE.MathUtils.degToRad(27);
  for (const [ra, dec, brightness] of [
    [11.062,61.75,1.83], [11.031,56.383,1.38], [11.897,53.695,1.48], [12.257,57.03,1.17],
    [12.9,55.96,1.83], [13.399,54.93,1.61], [13.793,49.31,1.8],
  ]) {
    const h = (8.45 - ra) * Math.PI / 12, d = THREE.MathUtils.degToRad(dec);
    const depth = Math.cos(h) * Math.cos(d);
    add(-Math.sin(h) * Math.cos(d), Math.sin(latitude) * Math.sin(d) + Math.cos(latitude) * depth,
      Math.sin(latitude) * depth - Math.cos(latitude) * Math.sin(d), brightness);
  }
  add(0, Math.sin(latitude), -Math.cos(latitude), 1.86);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('flux', new THREE.Float32BufferAttribute(flux, 1));
  return geometry;
}

/**
 * Billows travel with the texture, not with the visitor. Two different
 * heights let a low bank show through openings in the closer one. Sample
 * upwind for a silver edge and a little shadow in the troughs.
 */
function liftClouds(cloud: THREE.MeshBasicMaterial, direction: THREE.IUniform<THREE.Vector3>) {
  cloud.onBeforeCompile = shader => {
    shader.uniforms.lightBearing = direction;
    shader.vertexShader = /* glsl */ `
      uniform sampler2D map;
      uniform vec3 lightBearing;
      varying vec2 towardLight;
    ` + shader.vertexShader.replace('#include <begin_vertex>', /* glsl */ `
      #include <begin_vertex>
      vec3 localBearing=lightBearing*mat3(modelMatrix);
      towardLight=vec2(localBearing.x,-localBearing.z);
      float heightField=texture2D(map,vMapUv).a;
      transformed.y+=3.1*(heightField-.47);
    `);
    shader.fragmentShader = 'varying vec2 towardLight;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', /* glsl */ `
      #include <map_fragment>
      float bank=sampledDiffuseColor.a;
      float neighbour=texture2D(map,vMapUv+towardLight*.032).a;
      float shadow=max(0.,neighbour-bank);
      float lip=max(0.,bank-neighbour);
      diffuseColor.rgb*=vec3(.82,.89,.96)+lip*vec3(.6,.48,.33)-shadow*vec3(.34,.31,.27);
    `);
  };
  cloud.customProgramCacheKey = () => 'cloud-court-billows';
}

export function illuminateSky(
  dome: THREE.MeshBasicMaterial, canopy: THREE.MeshBasicMaterial, ridges: THREE.MeshBasicMaterial,
  clouds: THREE.MeshBasicMaterial[], field: THREE.Texture, radius: number,
) {
  const uniforms = {
    toMoon: { value: new THREE.Vector3(1, .45, -.24).normalize() },
    toSun: { value: new THREE.Vector3(-42, 28.5, 21).normalize() },
    cloudLight: { value: new THREE.Color(0xd8e6eb) },
    night: { value: 0 }, dawn: { value: 0 }, dusk: { value: 0 },
    overcast:{value:0}, distanceHaze:{value:0},
    phase: { value: 0 }, windTime: { value: 0 }, densityField: { value: field },
  };
  function tint(material: THREE.MeshBasicMaterial, role: string, code: string) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = 'varying vec3 vToSky;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nvToSky=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;');
      shader.fragmentShader = common + shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n' + code + /* glsl */ `
          if(overcast>.001){
            float low=1.-smoothstep(.03,.62,ray.y);
            float tone=dot(diffuseColor.rgb,vec3(.23,.65,.12));
            vec3 lead=mix(vec3(.29,.35,.416),vec3(.552,.623,.704),low);
            lead=mix(lead,mix(vec3(.023,.035,.069),vec3(.042,.07,.116),low),night);
            vec3 graphite=min(vec3(tone)*vec3(.67,.81,.89),lead*1.4);
            // Mountains emerge through the vapour in bands. Keep the rock
            // darker than the fog even when the courtyard itself disappears.
            float bloom=${role === 'ridges'
              ? 'clamp(.095+distanceHaze*11.5+.09*low+.16*valley+(.07+.16*band)*mist,.06,.88)'
              : 'clamp(.29+distanceHaze*9.5+.15*low,.05,.86)'};
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(graphite,lead,bloom),min(1.,overcast*1.24));
          }`);
    };
    material.customProgramCacheKey = () => 'cloud-court-' + role;
  }
  tint(dome, 'sky', skyWash);
  tint(canopy, 'canopy', canopyWash);
  tint(ridges, 'ridges', ridgeWash);
  const lightBearing = { value: uniforms.toSun.value.clone() };
  for (const layer of clouds) liftClouds(layer, lightBearing);
  const stars = new THREE.Points(northernSky(radius), new THREE.ShaderMaterial({
    uniforms, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float night, windTime;
      uniform vec3 toMoon;
      attribute float flux;
      varying float vFlux;
      void main() {
        vec3 ray=normalize(position);
        float pulse=.93+.07*sin(position.x*7.3+windTime*(.57+.22*flux));
        vFlux=flux*pulse*smoothstep(.27,.91,night)*smoothstep(.21,.55,ray.y)
          *smoothstep(.043,.16,length(ray-toMoon));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=1.18+3.1*flux;
      }`,
    fragmentShader: /* glsl */ `
      varying float vFlux;
      void main() {
        vec2 p=gl_PointCoord-.5;
        float r=dot(p,p);
        gl_FragColor=vec4(vec3(.8,.91,1.)*vFlux,exp(-47.*r)+.14*exp(-15.*r));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  stars.name = 'Dipper over the north hall';
  stars.renderOrder = -995;
  stars.frustumCulled = false;
  stars.visible = false;
  stars.userData.ignoreInteractionRay = true;
  const dawnColour = new THREE.Color(0xf0caba), duskColour = new THREE.Color(0xf19671);
  const moonCloud = new THREE.Color(0x3b5579);
  function setLight(state: ReturnType<typeof lightAt>, phase: number, moon: THREE.Vector3, overcast=0, veil=0) {
    const { dawn, dusk, night, azimuth, altitude } = state;
    uniforms.night.value = night;
    uniforms.overcast.value=overcast; uniforms.distanceHaze.value=veil;
    uniforms.dawn.value = dawn;
    uniforms.dusk.value = dusk;
    uniforms.phase.value = phase * Math.PI * 2;
    uniforms.toMoon.value.copy(moon);
    uniforms.toSun.value.set(Math.cos(azimuth), Math.tan(altitude), Math.sin(azimuth)).normalize();
    lightBearing.value.copy(uniforms.toSun.value).lerp(moon, THREE.MathUtils.smoothstep(night, .55, .97));
    uniforms.cloudLight.value.setHex(0xd8e6eb).lerp(dawnColour, dawn).lerp(duskColour, dusk).lerp(moonCloud, night);
    for (const layer of clouds) layer.color.copy(uniforms.cloudLight.value);
    stars.visible = night > .27 && overcast<.47;
  }
  return { setLight, stars, windTime: uniforms.windTime };
}
