import * as THREE from 'three';
import { COURTYARD_POOL as pool, POOL_WATER_Y as surface } from './water-court';
import type { Air } from './weather-cycle';
import type { Interaction } from './types';

// The last photograph in 骑行与园博苑 is stamped 2026.07.08 16:37.
// The shafts over this pool have a second, shorter life in late afternoon.
export const GARDEN_HOUR=16+37/60;
export function gardenBank(aspect:number,eyeHeight:number):Interaction{
  // Portrait views bring the blossom forward. In landscape keep the
  // bridge, eaves and reflection where they are in garden-hour.webp.
  const narrow=aspect<1;
  const [x,z,yaw,pitch]=narrow?[3.24,4.25,2.21,-.35]:[4.07,3.68,2.55,-.139];
  const approach=new THREE.Vector3(x,.3,z);
  const position=new THREE.Vector3(-Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw))
    .multiplyScalar(3.6).add(approach);
  position.y+=eyeHeight;
  return {id:'garden-light',kind:'print',label:'庭中荷池',labelEn:'the Lotus Pond',position,approach,meshes:[],radius:0};
}
export const besidePool=(x:number,z:number)=>x*x+(z-centre)*(z-centre)<5.15**2;
const {smoothstep}=THREE.MathUtils;
export function poolHaze(hour:number,air:Air){
  const morning=smoothstep(hour,5.65,6.85)*(1-smoothstep(hour,8.45,10.16));
  const afternoon=smoothstep(hour,15.5,GARDEN_HOUR)*(1-smoothstep(hour,GARDEN_HOUR,17.58));
  const day=smoothstep(hour,5.45,7.37)*(1-smoothstep(hour,17.08,18.74));
  const damp=smoothstep(air.fog,.006,.032);
  return ((morning*.49+afternoon)*(1-.52*air.overcast)+.42*day*damp)
    *(1-air.rain)*(1-air.snow);
}

// Two tileable fields. The low frequencies describe the shape of a ribbon
// of vapour, finer eddies curl it in a slightly different wind.
function drift(){
  const n=128, data=new Uint8Array(n*n*2);
  let seed=0x781637;
  const pick=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const ease=(a:number)=>a*a*(3-2*a);
  for(let k=0;k<2;k++){
    const field=new Float32Array(n*n);
    let weight=1,total=0;
    for(let size=4;size<=64;size*=2){
      const grid=Float32Array.from({length:size*size},pick);
      const sample=(x:number,z:number)=>grid[(z%size)*size+x%size];
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){
        const a=i*size/n,b=j*size/n;
        const x=Math.floor(a),z=Math.floor(b),u=ease(a-x),v=ease(b-z);
        const top=sample(x,z)*(1-u)+sample(x+1,z)*u;
        const bottom=sample(x,z+1)*(1-u)+sample(x+1,z+1)*u;
        field[j*n+i]+=weight*(top+(bottom-top)*v);
      }
      total+=weight;weight*=.55;
    }
    field.forEach((w,i)=>{data[i*2+k]=Math.floor(255*w/total)});
  }
  const texture=new THREE.DataTexture(data,n,n,THREE.RGFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

const centre=(pool.z0+pool.z1)/2;
const depth=1.23;
function slices(count:number,coarse:boolean){
  // An eye wading on the bed is still above the highest slice. Drawing
  // bottom to top allows the depth buffer to cut around every leaf and stem.
  // Interpolate the filtered light on this grid, rather than taking nine
  // shadow samples for every pixel on every layer.
  const width=pool.x1-pool.x0,length=pool.z1-pool.z0;
  const size=coarse?29:49;
  const plate=new THREE.PlaneGeometry(width,length,size,size);
  plate.rotateX(-Math.PI/2).translate(0,surface,centre);
  const g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',plate.getAttribute('position'));
  g.setIndex(plate.index);
  g.instanceCount=count;
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,surface+depth*.5,centre),Math.hypot(width,length,depth)*.5);
  return g;
}

export function makePoolVapour(scene:THREE.Scene,sun:THREE.DirectionalLight,coarse:boolean){
  const layers=coarse?9:16;
  const texture=drift();
  const uniforms={
    drift:{value:texture}, sunMap:{value:null as THREE.Texture|null},
    sunMatrix:{value:sun.shadow.matrix}, mapped:{value:0},
    time:{value:0}, density:{value:0}, sunlight:{value:1},
    bearing:{value:new THREE.Vector3()}, tint:{value:sun.color},
    origin:{value:new THREE.Vector3(0,surface,centre)},
    radius:{value:new THREE.Vector2((pool.x1-pool.x0)*.5,(pool.z1-pool.z0)*.5)},
    stepY:{value:depth/layers},
  };
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:`
      #include <packing>
      uniform mat4 sunMatrix;
      uniform sampler2D sunMap;
      uniform float stepY,mapped;
      varying vec3 here;
      varying float aperture;
      void main(){
        here=position+vec3(0.,(float(gl_InstanceID)+.5)*stepY,0.);
        vec3 shadow=(sunMatrix*vec4(here,1.)).xyz;
        aperture=0.;
        for(int i=0;i<9;i++){
          float angle=2.399963*float(i);
          vec2 disc=vec2(cos(angle),sin(angle))*sqrt(float(i)*.125);
          float z=unpackRGBAToDepth(texture2D(sunMap,shadow.xy+disc*vec2(.00125,.00148)));
          aperture+=step(shadow.z-.00021,z)/9.;
        }
        aperture=mix(1.,aperture,mapped);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(here,1.);
      }`,
    fragmentShader:`
      uniform sampler2D drift;
      uniform vec3 origin,bearing,tint;
      uniform vec2 radius;
      uniform float time,density,sunlight,stepY;
      varying vec3 here;
      varying float aperture;
      void main(){
        vec3 p=here-origin;
        vec3 sight=normalize(here-cameraPosition);
        vec2 rim=radius-abs(p.xz);
        float bank=smoothstep(.02,.74,min(rim.x,rim.y));
        vec2 wind=time*vec2(-.014,.005);
        vec2 st=p.xz*vec2(.255,.328)+wind+vec2(.23,-.17)*p.y;
        vec2 breeze=texture2D(drift,st*.78+wind).rg-.5;
        vec2 eddy=texture2D(drift,st*1.92+breeze*.18+vec2(.09,.31)*p.y-wind*.62).rg;
        float body=.46+breeze.x*.86+(eddy.x-.5)*.56;
        float h=p.y-.22-breeze.y*.65-eddy.y*.16;
        float shape=exp(-h*h*6.25)*smoothstep(.26,.76,body);
        float thread=p.x+.52*sin(2.1*p.z+.18*time)+breeze.x*.77;
        shape*=.22+.78*exp(-thread*thread*.89);
        // Follow the directional shadow through the bank. Only illuminated
        // droplets pick up the setting sun, leaving blue behind the eaves.
        vec2 intercept=p.xz-bearing.xz*p.y/max(.22,bearing.y);
        float cut=texture2D(drift,intercept*vec2(.71,.52)+.074*wind).g;
        float light=smoothstep(.16,.83,aperture)*sunlight*(.16+.84*smoothstep(.34,.66,cut));
        float face=max(dot(sight,bearing),0.);
        float glow=.24+2.12*face*face;
        float veil=(.31+.47*eddy.y)*smoothstep(.1,.65,p.y)*(1.-smoothstep(.73,1.2,p.y));
        float mass=bank*(shape+veil*(.08+.51*face))*density*stepY/max(.25,-sight.y);
        vec3 dusk=mix(vec3(.4,.55,.68),vec3(1.,1.,1.),.28);
        vec3 sun=mix(tint,vec3(1.),.52);
        vec3 colour=dusk*.64+sun*light*(1.+glow*1.25);
        float haze=1.-exp(-mass*(.28+2.04*light*glow));
        gl_FragColor=vec4(colour,haze);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const volume=new THREE.Mesh(slices(layers,coarse),material);
  volume.name='Light above the lotus leaves';
  volume.renderOrder=3;volume.frustumCulled=true;volume.visible=false;
  volume.userData.ignoreInteractionRay=volume.userData.ignoreAmbientOcclusion=true;
  volume.onBeforeRender=()=>{
    uniforms.sunMap.value=sun.shadow.map?.texture??null;
    uniforms.mapped.value=uniforms.sunMap.value?1:0;
  };
  scene.add(volume);
  return {
    update(seconds:number,hour:number,air:Air,eye:THREE.Vector3){
      const distance=Math.hypot(eye.x,eye.z-centre);
      const weight=poolHaze(hour,air)*(1-smoothstep(distance,8.5,14.5));
      volume.visible=weight>.002;
      if(!volume.visible)return;
      uniforms.bearing.value.subVectors(sun.position,sun.target.position).normalize();
      uniforms.time.value=seconds;
      uniforms.density.value=weight;
      uniforms.sunlight.value=(1-air.overcast)*smoothstep(sun.intensity,.65,2.6);
    },
    dispose(){volume.removeFromParent();volume.geometry.dispose();material.dispose();texture.dispose()},
  };
}
