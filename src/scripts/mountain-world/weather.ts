import * as THREE from 'three';
import { cloudAtlas, cloudMap } from './storm-map';
import { eaves, forecast, seasonAt, shelterAt, skies, type Air, type Forecast, type Sky } from './weather-cycle';

export function createWeather(scene:THREE.Scene,renderer:THREE.WebGLRenderer,paintedSky:THREE.Group,coarse:boolean) {
  const atlas=cloudAtlas(renderer,scene,paintedSky,coarse);
  const group=new THREE.Group();
  group.name='山候 · Clouds, eaves and falling water';
  group.userData.ignoreInteractionRay=group.userData.ignoreAmbientOcclusion=true;
  const time={value:0}, dark={value:0}, pixel={value:1};
  const uniforms={time,dark,pixel,wet:atlas.wet,ice:atlas.ice,fromCloud:atlas.fromCloud};
  const air:Air={...skies.clear};
  const keep:(THREE.BufferGeometry|THREE.Material)[]=[];
  let manual:Forecast='auto', sky:Sky='clear', checked=-1;
  let seed=18623;
  function rand(){ seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296; }
  function add<T extends THREE.Mesh|THREE.Points|THREE.LineSegments>(object:T,name:string):T{
    object.name=name;object.frustumCulled=false;object.renderOrder=17;
    object.userData.weather=object.userData.ignoreInteractionRay=object.userData.ignoreAmbientOcclusion=true;
    group.add(object); keep.push(object.geometry,object.material as THREE.Material);return object;
  }
  const points=(n:number,drips=false,snow=false)=>{
    const data:number[]=[],attrib:number[]=[];
    function drop(x:number,y:number,z:number) {
      const phase=rand(), rate=rand();
      for(const end of (snow?[0]:[0,1])) {
        data.push(x,y,z);attrib.push(phase,rate,end);
      }
    }
    if (drips) {
      for(const [x,z,w,d,h] of eaves) for(const side of [-1,1]){
        for(let u=.23;u<w*2-.1;u+=.14+rand()*.45)drop(x-w+u,h,z+side*d);
        for(let u=.22;u<d*2-.1;u+=.15+rand()*.44)drop(x+side*w,h,z-d+u);
      }
    } else for(let i=0;i<n;i++)drop(rand()*22,rand()*14,rand()*22);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(data,3));
    geometry.setAttribute('fall',new THREE.Float32BufferAttribute(attrib,3));
    return geometry;
  };
  const common=/* glsl */ `
    uniform float time, dark, wet, ice, pixel;
    attribute vec3 fall;
    varying float opacity;
    ${cloudMap}
  `;
  const fragment=/* glsl */ `
    varying float opacity;
    uniform float dark;
    void main(){
      gl_FragColor=vec4(mix(vec3(.76,.858,.92),vec3(.42,.58,.82),dark),opacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function strokes(eave:boolean) {
    return add(new THREE.LineSegments(points(coarse?3100:6100,eave),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms,fragmentShader:fragment,
      vertexShader:common+ /* glsl */ `
        void main() {
          float s=fall.x*6.283, t=time*(.86+.3*fall.y);
          vec3 p=position;
          ${eave? /* glsl */ `
            float age=fract(t*.62+fall.x);
            p.y-=age*age*13.+fall.z*(.012+age*.28);
            p.x+=age*age*.23;
            opacity=wet*(.45-.26*fall.z)*(1.-smoothstep(.38,.58,age));
          `: /* glsl */ `
            p+=vec3(t*.83+.14*sin(s+time*.74),-9.3*t,.31*t);
            p=mod(p-cameraPosition+vec3(11.,7.,11.),vec3(22.,14.,22.))-vec3(11.,7.,11.)+cameraPosition;
            p+=fall.z*vec3(-.021,.236,-.008)*(.63+.7*fall.x);
            opacity=wet*(.205-.168*fall.z)*(.68+.45*fall.x);
          `}
          float d=length(cameraPosition-p);
          opacity*=smoothstep(.35,1.1,d)*(1.-smoothstep(6.,${eave?'16.':'10.9'},d));
          opacity*=smoothstep(-.04,.035,aboveCourt(p));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
    })),eave?'Under the tiles':'Rain over the stone');
  }
  const rain=strokes(false), runnels=strokes(true);
  const snow=add(new THREE.Points(points(coarse?2350:3850,false,true),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,
    vertexShader:common + /* glsl */ `
      void main(){
        float s=fall.x*6.283, t=time*(.57+.86*fall.y);
        vec3 p=position+vec3(.32*t+.45*sin(t+s),-1.06*t+.065*sin(t*1.4+s),.24*cos(s+time*.84));
        p=mod(p-cameraPosition+vec3(11.,7.,11.),vec3(22.,14.,22.))-vec3(11.,7.,11.)+cameraPosition;
        float d=length(cameraPosition-p);
        opacity=ice*(.49+.32*fall.x)*smoothstep(.32,.82,d)*(1.-smoothstep(6.,10.8,d));
        opacity*=smoothstep(-.03,.12,aboveCourt(p));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        gl_PointSize=pixel*clamp((9.+9.*fall.y)/max(.35,d),1.18,5.2);
      }`,
    fragmentShader:fragment.replace(',opacity);',',opacity*(1.-smoothstep(.16,.51,length(gl_PointCoord-.5))));'),
  })),'Snow in the wind');
  const rainOnWater:{value:number}[]=[],pondFrost:{value:number}[]=[];
  scene.traverse(o=>{
    if(o instanceof THREE.Mesh && o.material?.userData?.poolRain) rainOnWater.push(o.material.userData.poolRain);
    if(o.userData.pondPlant&&o.userData.frost)pondFrost.push(o.userData.frost);
  });
  scene.add(group);
  function refresh() {
    const date=new Date();
    checked=Math.floor(date.getTime()/60000);
    sky=manual==='auto'?seasonAt(date):manual;
  }
  function update(elapsed:number,delta:number,night:number,reduced:boolean,initial=false) {
    if(manual==='auto'&&Math.floor(Date.now()/60000)!==checked)refresh();
    const amount=reduced||initial?1:1-Math.exp(-delta*2.7);
    const next=skies[sky];
    const move=(a:number,b:number)=>Math.abs(a-b)<.0001?b:a+(b-a)*amount;
    air.overcast=move(air.overcast,next.overcast);air.fog=move(air.fog,next.fog);
    air.rain=move(air.rain,next.rain);air.snow=move(air.snow,next.snow);
    atlas.wet.value=air.rain;atlas.ice.value=air.snow;
    group.visible=!reduced && air.rain+air.snow>.01;
    rain.visible=runnels.visible=air.rain>.01;
    for(const water of rainOnWater)water.value=reduced?0:air.rain;
    for(const frost of pondFrost)frost.value=air.snow;
    snow.visible=air.snow>.01;
    time.value=elapsed;dark.value=night;
    if (air.rain+air.snow>.001){
      atlas.measure(); pixel.value=renderer.getPixelRatio();
    }
  }
  return {
    select(choice?:string){manual=forecast(choice);refresh();},
    update,air,shelterAt,get sky(){return sky;},
    dispose(){group.removeFromParent();for(const item of keep)item.dispose();atlas.dispose();},
  };
}
