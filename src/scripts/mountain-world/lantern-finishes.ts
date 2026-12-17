import * as THREE from 'three';
import { panelTexture } from './joinery';
import type { SurfaceLibrary } from './materials';

export type Finishes = ReturnType<typeof lanternFinishes>;
/** Single ownership for per-room textures. Wood, cloth and stone use the
 * courtyard's world-space albedo/normal maps, also in the asset-free path. */
export function lanternFinishes(library:SurfaceLibrary, base:string) {
  const materials=new Set<THREE.Material>(), textures=new Set<THREE.Texture>();
  function keep<T extends THREE.Material>(m:T) { materials.add(m);return m; }
  function image<T extends THREE.Texture>(t:T) { textures.add(t);return t; }
  let disposed=false;
  const wood=keep(library.material('wood',{worldScale:.56,normalScale:.36,roughness:.72}));
  const red=keep(library.material('wood',{color:0xffb78c,worldScale:.72,roughness:.62,normalScale:.29}));
  const ebony=keep(library.material('wood',{color:0xb09a94,worldScale:.81,roughness:.42,normalScale:.18}));
  const boards=[0xc7b09c,0xcdbba9,0xb7a396].map(color=>
    keep(library.material('paleWood',{color,worldScale:.46,normalScale:.4,roughness:.85})));
  const stone=keep(library.material('limestone',{color:0xc5bbae,worldScale:.74,normalScale:.46}));
  const patina=keep(library.material('stone',{color:0x647b79,metalness:.24,worldScale:1.46,normalScale:.28}));
  const gold=keep(library.material('brass',{color:0xf8dc9b,worldScale:1.8,roughness:.376,normalScale:.16,metalness:.68}));
  const tile=keep(new THREE.MeshStandardMaterial({color:0x8a9fac,roughness:.72,vertexColors:true}));
  const ink=keep(new THREE.MeshStandardMaterial({color:0x233439,roughness:.72}));
  const silk=keep(library.material('paper',{worldScale:1.8,color:0xffe9ba}));
  silk.emissive.setHex(0xffac51);
  const lamp=keep(new THREE.MeshStandardMaterial({
    map:image(panelTexture(256,256,c=>{
      const shade=c.createLinearGradient(0,0,0,256);
      for(const [f,v] of [[0,'#8d5128'],[.23,'#efb765'],[.53,'#fff0c5'],[.8,'#ffcd75'],[1,'#944c17']] as const)
        shade.addColorStop(f,v);
      c.fillStyle=shade;c.fillRect(0,0,256,256);
      c.fillStyle='rgba(88,47,11,.12)';
      for(let i=2;i<256;i+=6)c.fillRect(0,i,256,1);
    })),
    emissive:0xffba6b,roughness:.93,
  }));
  lamp.emissiveMap=lamp.map;
  const glow={value:0};
  // Direct lantern light is small and local. Bake its falloff into only the
  // surfaces within reach, avoiding shadow passes for the twelve paper lamps.
  for (const m of [wood,red,ebony,gold,stone,patina,...boards]) {
    const previous=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.onBeforeCompile=(shader,renderer)=>{
      previous.call(m,shader,renderer);
      shader.uniforms.uLamp=glow;
      // Keep the little contact shadows local to the wood finish. The
      // footprints are measured from the undersides of the actual models.
      const timber=m===wood||m===red||m===ebony;
      shader.fragmentShader='uniform float uLamp;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 q=vSurfaceWorldPosition-vec3(26.,-1.5,-12.15);
      vec3 a=abs(q);
      float shadow=0.;
      if(q.y>-.015 && q.y<.015 && vSurfaceWorldNormal.y>.65) {
        shadow+=.61*exp(-length(abs(a.xz-vec2(2.11,3.54)))*4.);
        shadow+=.51*exp(-length(abs(a.xz-vec2(5.56,3.54)))*3.);
        shadow+=.48*exp(-min(abs(a.x-5.56),abs(a.z-3.54))*4.)*smoothstep(2.0,2.4,a.x);
        shadow+=.57*exp(-length(max(abs(q.xz-vec2(0.,.69))-vec2(.78,.34),vec2(0.)))*3.7);
        shadow+=.74*exp(-length(max(abs(q.xz-vec2(4.79,-.19))-vec2(.44,.85),vec2(0.)))*5.);
        shadow+=.62*exp(-length(max(abs(q.xz-vec2(3.83,-.19))-vec2(.185,.37),vec2(0.)))*7.);
        shadow+=.75*exp(-length(max(abs(q.xz+vec2(4.96,.14))-vec2(.38,1.34),vec2(0.)))*3.7);
        shadow+=.56*exp(-length(max(abs(q.xz+vec2(3.82,3.05))-vec2(.93,.25),vec2(0.)))*5.);
        diffuseColor.rgb*=1.-min(.8,shadow);
      }
      ${timber?`
      if(vSurfaceWorldNormal.y>.72){
        float occlusion=0.;
        if(abs(q.y-1.3225)<.004&&q.x>4.58){
          vec2 d=q.xz-vec2(4.79,-.19);
          occlusion+=.95*exp(-36.*max(0.,length(d-vec2(.018,0.))-.076));
          occlusion+=.85*exp(-29.*max(0.,length(d-vec2(.062,-.568))-.044));
          occlusion+=.91*exp(-36.*length(max(abs(d-vec2(.017,.562))-.059,vec2(0.))));
          occlusion+=.78*exp(-35.*length(max(abs(d-vec2(.028,-.354))-vec2(.05,.108),vec2(0.))));
        }
        if(abs(q.y-.862)<.004&&a.x<.88&&q.z>.2&&q.z<1.14){
          vec2 d=q.xz-vec2(0.,.69);
          occlusion+=.97*exp(-29.*length(max(abs(d)-vec2(.281,.337),vec2(0.))));
          occlusion+=.83*exp(-28.*length(max(abs(d-vec2(.552,.014))-vec2(.186,.263),vec2(0.))));
          occlusion+=.86*exp(-39.*length(max(abs(d+vec2(.54,-.02))-vec2(.175,.244),vec2(0.))));
        }
        if(abs(q.y-.8715)<.005&&q.x<-4.34){
          vec2 d=q.xz-vec2(-4.96,-.14);
          occlusion+=.92*exp(-45.*length(max(abs(d-vec2(.081,0.))-vec2(.222,.335),vec2(0.))));
          occlusion+=.85*exp(-31.*length(max(abs(vec2(d.x,abs(d.y))-vec2(.016,.804))-vec2(.2,.157),vec2(0.))));
        }
        diffuseColor.rgb*=1.-min(.88,occlusion);
      }
      `:''}
      `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 corner=vec3(a.x,q.y,a.z);
      float glow=.46*exp(-1.34*length(corner-vec3(4.88,2.58,2.57)));
      glow+=.83*exp(-1.75*length(vec3(a.x,q.y,q.z)-vec3(1.65,2.61,3.84)));
      glow+=.71*exp(-1.44*length(vec3(a.x,q.y,q.z)-vec3(1.,2.93,12.46)));
      glow+=.61*exp(-1.65*length(vec3(a.x,q.y,q.z)-vec3(1.,1.46,6.46)));
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.9,1.04,.38)*glow*uLamp;
      vec3 lampD=q-vec3(4.54,1.42,-.19);
      float readingBeam=exp(-2.1*length(lampD*vec3(1.15,.80,.95)))*smoothstep(-.38,.22,-lampD.y);
      float albumLight=exp(-1.3*length(q-vec3(-4.5,2.02,-.19)));
      float lanternLight=exp(-2.*length(q-vec3(0.,1.49,1.41)));
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.69,.42)*(readingBeam*1.46+albumLight*.91+lanternLight*.72);
      ${m===gold||m===patina?`
      // The cool strip of the long window contrasts with brass under
      // the two warm lamps. Reflections move with the visitor's eye.
      vec3 r=reflect(normalize(vSurfaceWorldPosition-cameraPosition),normalize(vSurfaceWorldNormal));
      float windowStrip=exp(-36.*abs(r.y-.115))*(.29+.71*abs(r.z));
      vec3 towardsLamp=mix(vec3(.0,1.58,.69)-q,-lampD,step(2.8,q.x));
      float spot=pow(max(0.,dot(r,normalize(towardsLamp))),21.);
      vec3 shine=vec3(.48,.57,.54)*windowStrip+vec3(1.32,.81,.37)*spot;
      totalEmissiveRadiance+=shine*${m===gold?'1.':'0.36'};
      `:''}
      `);
    };
    m.customProgramCacheKey=()=>key+'/illuminated-deck/'+(m===gold?'brass':m===patina?'patina':
      m===wood||m===red||m===ebony?'timber':'plain');
  }
  function load(src:string, ready:(t:THREE.Texture)=>void, flipY = true) {
    void library.print(src, flipY).then(t=>{
      if(disposed){t.dispose();return;}
      t.anisotropy=4;t.colorSpace=THREE.SRGBColorSpace;ready(image(t));
    }).catch(()=>{ /* textured paper/wood remains available */ });
  }
  load(base+'/world/oiled-elm.webp',t=>{
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    for(const m of boards){m.map=t;m.needsUpdate=true;}
  });
  function update(night:number,pulse:number) {
    lamp.emissiveIntensity=(.76+night*.88)*(1+pulse);
    silk.emissiveIntensity=.033+.113*night;
    glow.value=(.28+night*1.72)*(1+pulse);
  }
  function dispose() {
    disposed=true;
    materials.forEach(m=>m.dispose());
    textures.forEach(t=>t.dispose());
  }
  return {wood,red,ebony,boards,stone,patina,gold,tile,ink,silk,lamp,keep,image,load,update,dispose};
}
