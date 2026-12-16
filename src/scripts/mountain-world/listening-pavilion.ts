import * as THREE from 'three';
import { batch } from './joinery';
import { architecturalBlock, seeded } from './environment-geometry';
import { RIDGE as plan, RIDGE_FLOOR as deck, ridgeRiseAt } from './hall-terrace';
import { rectangularRing, tiledRoof } from './tiled-roof';
import { createInstrument } from './instrument';
import { growCliff } from './listening-rock';
import type { SurfaceLibrary } from './materials';
import type { Environment, Furnishings, Interaction } from './types';

interface Options {
  scene: THREE.Scene; surfaces: SurfaceLibrary; environment: Environment; furniture: Furnishings;
  en: boolean; signal: AbortSignal; coarse: boolean; base: string;
  onReadingChange: (open: boolean) => void; onPost: (id: string) => void;
}

const {x:X,z:Z,half:half,bridgeZ,halfWidth:w} = plan;
const deskZ = Z - .8;
const south = Z+half, north = Z-half, east = X+half, west = X-half;
const V = THREE.Vector3;

// All of these are outside the original cliff. Never feed the new beams to the
// Blender course matcher, whose identities include the old neighbours.
export function buildListeningPavilion(options: Options) {
  const { scene, surfaces, environment, furniture, base, coarse } = options;
  const root = new THREE.Group(), span = new THREE.Group(), room = new THREE.Group(), details = new THREE.Group();
  root.name = '听山亭 · West Cliff'; root.add(span,room,details);
  openLanding(environment.root);
  environment.root.add(root);
  const {walkAreas, colliders, overheads} = environment;
  function solid(x:number,z:number,halfX:number,halfZ:number) { colliders.push({x,z,halfX,halfZ}); }
  walkAreas.push({x:(plan.start+X-w)/2,z:bridgeZ,halfX:(plan.start-X+w)/2,halfZ:w},
    {x:X,z:(south+bridgeZ-w)/2,halfX:w,halfZ:(bridgeZ-w-south)/2},
    {x:X,z:Z,halfX:half,halfZ:half});
  const materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  function keep<T extends THREE.Material>(m:T):T { materials.add(m);return m; }
  let disposed = false;
  function map(path:string,m:THREE.MeshStandardMaterial,repeat=true) {
    void surfaces.print(path).then(tex=>{
      if(disposed) {tex.dispose();return;}
      tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
      if(repeat) tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
      textures.add(tex);m.map=tex;m.needsUpdate=true;
    }).catch(()=>{ /* The generated surface is also available offline. */ });
  }
  const wood = keep(surfaces.material('wood',{worldScale:.56,normalScale:.36,roughness:.8}));
  const boards = [0xb8a392,0xc8b6a6,0xa89487].map(color=>keep(surfaces.material('paleWood',{color,worldScale:.48,normalScale:.39})));
  const red = keep(surfaces.material('wood',{color:0xffaf88,worldScale:.63,normalScale:.28,roughness:.66}));
  const stone = keep(surfaces.material('limestone',{color:0xc0b5a3,worldScale:.63,normalScale:.42}));
  const patina = keep(surfaces.material('stone',{color:0x678284,metalness:.23,worldScale:1.6,normalScale:.24}));
  const gold = keep(surfaces.material('brass',{color:0xffde95,worldScale:1.8,roughness:.52,normalScale:.16,metalness:.53}));
  const iron = keep(new THREE.MeshStandardMaterial({color:0x363332,metalness:.52,roughness:.61}));
  const light = keep(surfaces.material('paper',{worldScale:2,color:0xffde8f}));
  light.emissive.setHex(0xff963a);
  // The lathe UVs survive batching. Paper transmits more light near the wick
  // than at the rims and along the longer, grazing path through its fibres.
  const paperShader = light.onBeforeCompile, paperKey = light.customProgramCacheKey();
  light.onBeforeCompile = (shader, renderer) => {
    paperShader.call(light, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vShade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade=uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vShade;')
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float eyeCos = max(0., dot(normalize(vViewPosition), normal));
        float wick = exp(-14.*pow(abs(vShade.y-.49), 2.)) * (.34+.66*eyeCos);
        float wire = .95+.05*cos(113.097*vShade.y);
        totalEmissiveRadiance *= (.19+1.36*wick) * wire;
        totalEmissiveRadiance *= mix(vec3(.99,.64,.39),vec3(1.,1.21,1.62),wick);
      `);
  };
  light.customProgramCacheKey=()=>paperKey+'/tapered-silk';
  const ink = keep(new THREE.MeshStandardMaterial({color:0x253e40,roughness:.82}));
  const tile = keep(new THREE.MeshStandardMaterial({color:0x819da8,vertexColors:true,roughness:.63}));
  // Contact under the objects stays in world space and survives the smooth
  // renderer (which deliberately skips screen-space ambient occlusion).
  function contact(m:THREE.MeshStandardMaterial,table=false) {
    const baseShader=m.onBeforeCompile, key=m.customProgramCacheKey();
    m.onBeforeCompile=(shader,renderer)=>{
      baseShader.call(m,shader,renderer);
      const shadows=table?`
        vec2 a=abs(q);
        float occlusion=.62*(1.-smoothstep(0.,.076,length(max(a-vec2(.36,.184),0.))));
        occlusion+=.7*exp(-length(q-vec2(.86,.283))*15.);
        occlusion+=.6*exp(-length(max(abs(q-vec2(.86,-.08))-vec2(.14,.185),0.))*16.);
        occlusion+=.6*exp(-length(max(abs(q+vec2(.87,.016))-vec2(.20,.051),0.))*20.);
        float wear=1.-smoothstep(0.,.024,abs(a.y-.49));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.35,.155,.055),.34*wear);
        diffuseColor.rgb*=1.-clamp(occlusion,0.,.84);
      `:`
        vec2 a=abs(q);
        float legs=length(a-vec2(1.046,.356));
        float shadow=.62*exp(-legs*10.);
        shadow+=.39*exp(-length(max(a-vec2(.9,.21),0.))*2.6);
        shadow+=.47*exp(-length(max(abs(q-vec2(-2.43,1.33))-vec2(.23,.72),0.))*5.);
        shadow+=.64*exp(-length(abs(vec2(q.x,q.y-.80))-vec2(2.45,2.29))*5.);
        float wall=abs(q.y+1.49);
        shadow+=.46*exp(-wall*4.)*(1.-smoothstep(2.36,2.58,a.x));
        diffuseColor.rgb*=1.-min(shadow,.77);
      `;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        if (vSurfaceWorldNormal.y>.65 && abs(vSurfaceWorldPosition.y-${table?'3.08':'2.25'}) < .03) {
          vec2 q=vSurfaceWorldPosition.xz-vec2(${X.toFixed(2)},${deskZ.toFixed(2)});
          ${shadows}
        }
      `);
    };
    m.customProgramCacheKey=()=>key+(table?'/desk-contact':'/floor-contact');
  }
  boards.forEach(m=>contact(m));contact(red,true);
  void surfaces.print(base+'/world/oiled-elm.webp').then(t=>{
    if(disposed) {t.dispose();return;}
    textures.add(t);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
    for(const m of boards){m.map=t;m.needsUpdate=true;}
  }).catch(()=>{});
  const rng = seeded(811);
  const put=(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D)=>{
    const p=new THREE.Mesh(g,m);p.position.set(x,y,z);p.castShadow=p.receiveShadow=true;parent.add(p);return p;
  };
  let target:THREE.Group=span;
  function box(m:THREE.Material,x:number,y:number,z:number,a:number,b:number,c:number,edge=.009) {
    return put(edge ? architecturalBlock(a,b,c,edge) : new THREE.BoxGeometry(a,b,c),m,x,y,z,target);
  }
  function lathe(m:THREE.Material,x:number,y:number,z:number,section:number[][],n=16) {
    return put(new THREE.LatheGeometry(section.map(([r,h])=>new THREE.Vector2(r,h)),n),m,x,y,z,target);
  }
  function member(m:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,d:number,h=d) {
    const mid=a.clone().lerp(b,.5);
    const p=box(m,mid.x,mid.y,mid.z,d,h,a.distanceTo(b),d>.1?.009:0);
    p.lookAt(b);return p;
  }
  function post(x:number,y:number,z:number){
    box(wood,x,y+.46,z,.127,1.07,.127);
    box(iron,x,y+.095,z,.144,.13,.144,.004);
    box(patina,x,y+.972,z,.155,.089,.155);
    box(gold,x,y+.931,z,.156,.013,.156,.002);
    lathe(patina,x,y+1.014,z,[[.105,0],[.068,.039],[.077,.06],[.067,.093],[.009,.123],[0,.123]],8);
    solid(x,z,.075,.075);
  }
  function rail(x0:number,z0:number,x1:number,z1:number,bays:number, stair=false,skipFirst=false) {
    const y=(z:number)=>stair ? .30+ridgeRiseAt(z):z<=south+.01?deck:.30;
    const dx=(x1-x0)/bays,dz=(z1-z0)/bays;
    for(let i=0;i<=bays;i++) {
      const x=x0+i*dx,z=z0+i*dz;
      if(i||!skipFirst) post(x,y(z),z);
      if(!i) continue;
      const centre=new V(x-dx/2,(y(z)+y(z-dz))/2,z-dz/2);
      solid(centre.x,centre.z,Math.abs(dx)*.5+.043,Math.abs(dz)*.5+.043);
      for(const [height,thick] of [[.865,.086],[.25,.065]]) {
        member(wood,new V(x-dx,y(z-dz)+height,z-dz),new V(x,y(z)+height,z),thick);
      }
      // Recessed lattice, with a single lozenge between two shoulders.
      const at=(t:number,h:number)=>new V(x+dx*(t-1),THREE.MathUtils.lerp(y(z-dz),y(z),t)+h,z+dz*(t-1));
      for(const t of [.21,.79]) member(wood,at(t,.25),at(t,.86),.043);
      for(const side of [.21,.79]) for(const h of [.26,.85]) member(wood,at(side,.555),at(.5,h),.034);
      member(wood,at(.50,.26),at(.50,.85),.031);
      member(gold,at(.47,.55),at(.53,.55),.061);
    }
  }
  function lantern(x:number,y:number,z:number,r:number) {
    const h=r*1.76;
    lathe(light,x,y,z,[[.7,-1],[.95,-.73],[1,-.4],[1,.4],[.95,.73],[.7,1]].map(([a,b])=>[a*r,h*b*.5]),16);
    for(const k of [-1,1]) {
      box(iron,x,y+k*h*.54,z,r*1.66,.048,r*1.66);
      box(gold,x,y+k*h*.48,z,r*1.53,.025,r*1.53,.003);
    }
    for(let i=0;i<12;i++) {
      const a=Math.PI*i/6;
      const pt=(t:number,s:number)=>new V(x+r*s*Math.cos(a),y+t*h,z+r*s*Math.sin(a));
      for(const k of [-1,1]){
        member(iron,pt(0,1.015),pt(k*.23,1.015),.014);
        member(iron,pt(k*.23,1.015),pt(k*.385,.963),.014);
        member(iron,pt(k*.385,.963),pt(k*.5,.74),.014);
      }
    }
  }
  function tread(x:number,z:number,width:number,depth:number,top:number,runX:boolean,thick=.109) {
    const board=boards[Math.floor(rng()*3)];
    box(board,x,top-thick/2,z,width-.005,thick,depth-.005,.006);
    for(const k of [-1,1]) {
      const dx=runX?0:k*(width*.5-.22),dz=runX?k*(depth*.5-.22):0;
      put(new THREE.CylinderGeometry(.016,.016,.006,7),iron,x+dx,top+.001,z+dz,target);
    }
  }
  const end=X-w, len=plan.start-end;
  const n=Math.round(len/.25);
  for(let i=0;i<n;i++)tread(plan.start-(i+.5)*len/n,bridgeZ,len/n,2*w,.302,true);
  for(let i=0;i<5;i++)tread(-13.44,4.60-(i+.5)*.236,1,.236,.302,false);
  for(const side of [-1,1]) {
    const z=bridgeZ+side*(w-.085);
    rail(side>0?end+.085:X+w-.085,z,side>0 ? plan.start-.15 : -14.89,z,side>0?6:4);
    for(const h of [.06,-.18])box(wood,(plan.start+end)/2,h,z,len,.247,.196);
    for(const [x,s] of [[-15.2,-1],[-22.3,1]]) {
      member(wood,new V(x,-3.42,z),new V(x+s*3.3,-.22,z),.24);
      box(iron,x+s*2.95,-.043,z,.11,.543,.219);
    }
  }
  rail(end+.085,bridgeZ+w-.085,end+.085,bridgeZ-w+.085,1,false,true);
  for (const x of [-15.6,-18.55,-21.57]) box(wood,x,-.37,bridgeZ,.28,.22,2*w+.34);
  // The first stair starts beyond the turning square. A rock shoulder carries the half landing.
  let last=bridgeZ-w, level=.30;
  function flat(stop:number) {
    const count=Math.ceil((last-stop)/.28);
    for(let i=0;i<count;i++)tread(X,last-(i+.5)*(last-stop)/count,2*w,(last-stop)/count,level,false);
    last=stop;
  }
  for(const {toe,count} of plan.flights) {
    flat(toe);
    for(let i=0;i<count;i++) {
      level+=plan.riser;
      tread(X,toe-(i+.5)*plan.tread,2*w,plan.tread,level,false,.168);
      box(patina,X,level-.033,toe-i*plan.tread-.002,2*w-.06,.025,.009,0);
    }
    last=toe-count*plan.tread;
  }
  flat(south);
  const corners=[bridgeZ-w+.085,3.99,2.09,.61,-.91,-2.43,south];
  for(const k of [-1,1]) {
    const x=X+k*(w-.085);
    for(let i=1;i<corners.length;i++){
      const a=corners[i-1],b=corners[i];
      rail(x,a,x,b,1,true,true);
      member(wood,new V(x,ridgeRiseAt(a)+.048,a+.07),new V(x,ridgeRiseAt(b)+.048,b-.07),.22,.32);
    }
    for(const z of [2.09,-2.43]){
      const y=ridgeRiseAt(z)+.3;
      box(wood,x,y-1.19,z,.21,1.94,.21);
      box(wood,X,y-.47,z,2.2,.15,.24);
      member(wood,new V(x,y-2,z),new V(x,y-.43,z+1.4),.17);
      lantern(x,y+1.29,z,.155);
      box(iron,x,y+1.125,z,.10,.18,.10);
    }
  }
  // Pavilion deck and keeper rails. The back walk is continuous behind the writing desk.
  target=room;
  for(let i=0;i<25;i++)tread(X,south-(i+.5)*2*half/25,2*half,2*half/25,deck,false,.135);
  for(const k of [-1,1]) {
    for(const d of [0,1]) {
      const x=X+k*(half-.17-d*1.08),z=Z+k*(half-.17-d*1.08);
      box(wood,x,deck-.302,Z,.23,.36,2*half+.12);
      box(wood,X,deck-.524,z,half*2+.14,.21,.23);
    }
    rail(X+k*(w-.085),south-.11,X+k*(half-.11),south-.11,2,false,true);
    rail(X+k*(half-.11),south-.11,X+k*(half-.11),north+.11,4,false,true);
  }
  rail(west+.11,north+.11,east-.11,north+.11,4,false,true);
  const px=2.45,pz=2.29,beamY=deck+3.06;
  const roof=tiledRoof({name:'听山亭 · rolled hips',eave:rectangularRing(X,Z,3.47,3.26),
    ridge:rectangularRing(X,Z,1.38,.066),height:beamY+.125,rise:1.63,lift:.60,tileWidth:.245,gildedVerge:true,detailRadius:18},
    {tile,ridge:ink,soffit:wood,timber:red,bronze:gold});
  // Keep cap and rafter instance matrices intact when baking the static faces.
  // The roof uses world coordinates and an identity parent.
  const instances: THREE.Object3D[] = [];
  roof.traverse(part => { if (part instanceof THREE.InstancedMesh||part.userData.distantTiles) instances.push(part); });
  for (const part of instances) root.add(part);
  room.add(roof);
  overheads.push({x:X,z:Z,halfX:3.45,halfZ:3.22,bottom:beamY-.26});
  for(const k of [-1,1]){
    const x=X+k*px,z=Z+k*pz;
    for(const sign of [-1,1]){
      const zp=Z+sign*pz;
      solid(x,zp,.198,.198);
      lathe(stone,x,deck,zp,[[.239,0],[.239,.09],[.222,.123],[.183,.13],[.199,.167],[.192,.222],[.153,.264],[0,.264]]);
      lathe(red,x,deck,zp,[[.151,.26],[.151,.52],[.144,2.78],[.158,3.16]],24);
      for(const h of [.27,.49,2.58,2.76]) {
        lathe(h<.3?patina:gold,x,deck+h,zp,[[.154,0],[.154,.026],[.148,.032]]);
      }
      for(const [h,a,b] of [[.0,.39,.32],[.107,.63,.56],[.207,.87,.70]]) {
        box(wood,x,beamY-.31+h,zp,a,.109,b*.43);
        box(patina,x,beamY-.20+h,zp,a*.40,.10,b);
      }
      member(red,new V(x,beamY-.56,zp),new V(x-k*.67,beamY-.12,zp),.115);
      member(red,new V(x,beamY-.56,zp),new V(x,beamY-.12,zp-sign*.67),.115);
    }
    for(const [h,b,m] of [[-.03,.24,ink],[-.17,.042,gold],[.147,.14,red]] as const) {
      box(m,X,beamY+h,z,5.96,b,.21);
      box(m,x,beamY+h,Z,.22,b,5.43);
    }
    const lx=X+1.76*k,lz=Z+pz;
    box(iron,lx,beamY-.288,lz,.021,.257,.021);
    lantern(lx,beamY-.614,lz,.234);
    lathe(red,lx,beamY-.854,lz,[[.05,-.19],[.025,-.06],[.032,-.029],[.012,.01]]);
    overheads.push({x:lx,z:lz,halfX:.21,halfZ:.21,bottom:beamY-1.044});
  }
  box(ink,X,beamY+1.797,Z,2.81,.176,.195);
  box(gold,X,beamY+1.887,Z,2.83,.017,.168);
  // The round opening has two real faces. The lozenge lattice returns
  // around the jambs. The desk leaves a 92 cm aisle inside the window.
  const windowZ=Z-pz, cy=deck+1.57;
  const windowShape=new THREE.Shape();
  windowShape.moveTo(-px,-1.57);
  windowShape.lineTo(px,-1.57);windowShape.lineTo(px,1.37);windowShape.lineTo(-px,1.37);windowShape.closePath();
  const hole=new THREE.Path();hole.absarc(0,0,1.18,0,Math.PI*2,true);windowShape.holes.push(hole);
  const plaster=keep(surfaces.material('plaster',{color:0xe4d9be,worldScale:.75,normalScale:.23}));
  put(new THREE.ExtrudeGeometry(windowShape,{depth:.12,bevelEnabled:false,curveSegments:48}),plaster,X,cy,windowZ-.06,room);
  solid(X,windowZ,px,.074);
  for(const k of [-1,1]){
    for(const [r,t,m] of [[1.195,.068,wood],[1.11,.018,gold],[1.295,.016,ink]] as const)
      put(new THREE.TorusGeometry(r,t,8,80),m,X,cy,windowZ+k*.06,room);
    for(const side of [-1,1]) {
      const x=X+side*1.83,z=windowZ+k*.092;
      box(ink,x,cy-.06,z,.79,2.66,.048);
      for(const sign of [-1,1])box(red,x+sign*.408,cy-.06,z,.072,2.66,.067);
      for(let i=-3;i<=3;i++){
        const yy=cy+i*.36;
        for(const dx of [-1,1]) for(const d of [-1,1]){
          member(wood,new V(x,yy-.06,z+k*.034),new V(x+dx*.38,yy-.06+d*.18,z+k*.034),.041);
        }
        if(i%2===0)box(gold,x,yy-.06,z+k*.054,.072,.072,.018,0).rotation.z=Math.PI/4;
      }
    }
  }
  // A shallow coffer. The joints meet the rising underside instead of hanging in space.
  for (const k of [-1,1]) {
    box(wood,X+k*1.4,beamY+.19,Z,.127,.18,5.04);
    member(wood,new V(X+k*1.4,beamY+.22,Z),new V(X+k*1.4,beamY+1.65,Z),.16);
    for(const s of [-1,1])member(wood,new V(X+k*1.4,beamY+.22,Z+s*1.63),new V(X+k*1.4,beamY+1.36,Z),.127);
  }
  // Tapered purlins and painted tie ends follow the concave roof profile.
  const frieze=keep(new THREE.MeshStandardMaterial({color:0xeac998,roughness:.84}));
  map(base+'/world/cloud-crane-frieze.webp',frieze,false);
  for(const k of [-1,1]){
    const z=Z+pz*k;
    for(const side of [-1,1]) {
      const trim=put(new THREE.PlaneGeometry(1.17,.209),frieze,X+side*1.414,beamY-.036,z+k*.111,room);
      trim.rotation.y=k>0?0:Math.PI;
    }
    const fascia=put(new THREE.PlaneGeometry(2.54,.19),frieze,X+k*(px-.113),beamY-.036,Z,room);
    fascia.rotation.y=-k*Math.PI/2;
    for(let j=0;j<5;j++) {
      const t=.27+j*.142,run=3.26*(1-t)+.066*t;
      const y=beamY+.125+1.63*(.20*t+.8*t*t)-.20;
      box(j%2?red:wood,X,y,Z+k*run,2*(3.47-2.09*t),.112,.124);
    }
    for(let i=0;i<11;i++){
      const x=X+(i-5)*.38;
      member(red,new V(x,beamY+.164,z),new V(X+(i-5)*.23,beamY+.786,Z+k*.994),.078);
      member(red,new V(X+(i-5)*.23,beamY+.786,Z+k*.994),new V(X+(i-5)*.17,beamY+1.618,Z),.078);
    }
  }
  for(const side of [-1,1]){
    box(red,X+side*1.42,beamY+1.721,Z,.074,.24,.285);
    lathe(gold,X+side*1.42,beamY+1.822,Z,[[.082,0],[.082,.038],[.05,.075],[.055,.116],[0,.20]]);
    box(ink,X+side*1.42,beamY+.166,Z,.185,.105,4.64);
    for(const dz of [-1.74,-.71,.71,1.74]){
      box(gold,X+side*1.42,beamY+.165,Z+dz,.19,.11,.035,.003);
    }
  }
  // The bronze bell hangs from its own cord, clear of the lantern and heads.
  const chime=new THREE.Group();
  target=chime;
  chime.position.set(X-1.23,beamY-.39,Z+pz);
  box(iron,0,.108,0,.009,.224,.009,0);
  overheads.push({x:X-1.23,z:Z+pz,halfX:.105,halfZ:.09,bottom:beamY-.81});
  lathe(gold,0,-.16,0,[[.083,0],[.083,.012],[.057,.049],[.044,.121],[.018,.137],[.012,.16]]);
  box(iron,0,-.207,0,.006,.18,.006,0);
  box(red,0,-.333,0,.052,.164,.007,.002);
  box(gold,0,-.394,0,.054,.015,.009,.002);
  root.add(chime);
  target=room;
  const label=(text:string,color:string,bg:string,width:number,height:number)=>{
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const c=canvas.getContext('2d')!;c.fillStyle=bg;c.fillRect(0,0,width,height);
    c.strokeStyle=color;c.lineWidth=3;c.strokeRect(9,9,width-18,height-18);
    c.textAlign='center';c.textBaseline='middle';c.font=Math.round(height*.66)+'px "Cloudrest Inscription", KaiTi, STKaiti, "Courtyard Lettering", serif';
    c.fillStyle=color;c.fillText(text,width/2,height*.53,width*.91);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;textures.add(tex);
    return keep(new THREE.MeshStandardMaterial({map:tex,roughness:.76}));
  };
  box(wood,X,beamY-.16,Z+pz+.132,1.69,.545,.135);
  put(new THREE.PlaneGeometry(1.592,.46),label('听 山 亭','#efce88','#193a38',768,220),X,beamY-.16,Z+pz+.205,room);
  // A wayfinding tablet on the outside rail, facing the chess game.
  const markerX=-15.67,markerZ=bridgeZ+w-.083;
  box(wood,markerX,1.443,markerZ,.132,1.12,.124);
  const finger=box(wood,markerX+.061,1.773,markerZ-.014,.085,.271,.91);
  finger.rotation.y=.23;
  const sign=put(new THREE.PlaneGeometry(.858,.225),label(options.en?'Ridge  ›':'听 山 亭  ›','#f7dc9c','#442613',640,170),markerX+.106,1.773,markerZ-.025,span);
  sign.rotation.y=Math.PI/2+.23;
  const top=deck+.83,dz=deskZ;
  box(red,X,top-.045,dz,2.57,.09,1.01,.019);
  box(wood,X,top-.128,dz,2.25,.093,.792);
  solid(X,dz,1.28,.5);
  for(const k of [-1,1]) {
    const x=X+k*1.046;
    box(red,x,deck+.198,dz,.061,.066,.753);
    box(gold,X,top-.06,dz+k*.506,2.47,.009,.005,0);
    for(const s of [-1,1]) {
      const z=dz+s*.356;
      box(red,x,deck+.38,z,.10,.76,.10);
      box(patina,x,deck+.051,z,.115,.102,.115);
      box(wood,x,deck+.65,z,.149,.138,.149);
      member(wood,new V(x,deck+.489,z),new V(x-k*.232,top-.144,z),.049);
    }
  }
  // Edge-on books and an inkstone, placed out of the wheel's arc.
  target=details;
  const paper=keep(surfaces.material('paper',{color:0xf1dfbb,worldScale:2.7}));
  for(let i=0;i<3;i++) {
    const x=X+.846+i*.023,z=dz-.09+i*.021,y=top+i*.047;
    const angle=.17-.14*i;
    box(paper,x,y+.023,z,.321,.040,.433,.004).rotation.y=angle;
    for(const a of [.002,.044])box(i===1?red:ink,x,y+a,z,.329,.006,.445,.002).rotation.y=angle;
  }
  const tea=keep(new THREE.MeshStandardMaterial({color:0x71310e,roughness:.15}));
  const celadon=keep(surfaces.material('ceramic',{color:0xc3d9cd,worldScale:4,normalScale:.08,roughness:.26}));
  const cupX=X+.86,cupZ=dz+.283;
  lathe(celadon,cupX,top,cupZ,[[.042,0],[.043,.017],[.064,.035],[.074,.086],[.079,.099],[.074,.102],[.065,.08],[0,.023]],24);
  put(new THREE.CylinderGeometry(.066,.061,.009,24),tea,cupX,top+.078,cupZ,details);
  const binding=label('傅 里 叶 级 数','#473930','#e3c997',384,85);
  const title=put(new THREE.PlaneGeometry(.21,.046),binding,X+.982,top+.1419,dz-.06,details);
  title.rotation.set(-Math.PI/2,Math.PI/2+.11,0,'YXZ');
  const slip=label('争 如 清 月 下　听 人 笑 语 流','#53352a','#ecdabb',1000,146);
  const bookmark=put(new THREE.PlaneGeometry(.395,.058),slip,X-.67,top+.002,dz+.256,details);
  bookmark.rotation.set(-Math.PI/2,.21,0,'YXZ');
  // A brush with a ceramic rest and tapered tip next to the folded verse.
  const tip=X+.491;
  box(celadon,tip,top+.019,dz+.10,.133,.039,.043);
  member(wood,new V(tip,top+.021,dz+.41),new V(tip+.054,top+.054,dz-.19),.014);
  member(gold,new V(tip+.05,top+.051,dz-.16),new V(tip+.055,top+.054,dz-.204),.017);
  const nib=put(new THREE.ConeGeometry(.009,.066,10),ink,tip+.057,top+.055,dz-.237,details);
  nib.rotation.x=-Math.PI/2;
  const mist=document.createElement('canvas');mist.width=mist.height=48;
  const mistPen=mist.getContext('2d')!,fog=mistPen.createRadialGradient(24,24,0,24,24,24);
  fog.addColorStop(0,'#fff');fog.addColorStop(.62,'rgba(255,255,255,.19)');fog.addColorStop(1,'rgba(255,255,255,0)');
  mistPen.fillStyle=fog;mistPen.fillRect(0,0,48,48);
  const mistTexture=new THREE.CanvasTexture(mist);textures.add(mistTexture);
  const plume=new THREE.Points(new THREE.BufferGeometry(),keep(new THREE.PointsMaterial({color:0xfff8e8,
    transparent:true,map:mistTexture,opacity:.062,depthWrite:false,size:.059})));
  const vapor=new THREE.BufferAttribute(new Float32Array(72*3),3);
  plume.geometry.setAttribute('position',vapor);plume.frustumCulled=false;
  plume.position.set(cupX,top+.104,cupZ);plume.userData.ignoreAmbientOcclusion=true;
  const frame=new THREE.Group();frame.position.set(X-.869,top,dz-.015);
  frame.rotation.y=.20;
  target=frame;
  box(wood,0,.186,0,.457,.344,.029).rotation.x=-.24;
  box(paper,0,.187,.017,.430,.313,.012,.002).rotation.x=-.24;
  const photo=keep(new THREE.MeshStandardMaterial({roughness:.61,color:0xfff4d9}));
  map(base+'/world/ride-to-the-sea.webp',photo,false);
  put(new THREE.PlaneGeometry(.397,.258),photo,0,.203,.024,frame).rotation.x=-.24;
  box(wood,0,.013,0,.438,.026,.133);
  member(wood,new V(0,.229,-.037),new V(0,.015,-.15),.025);
  const bench=new THREE.Group();target=bench;
  const bx=X-2.43,bz=Z+.53;
  box(wood,bx,deck+.437,bz,.627,.099,1.65);
  box(ink,bx,deck+.501,bz,.54,.049,1.52,.028);
  box(red,bx-.28,deck+.768,bz,.079,.098,1.68);
  for(const k of [-1,1]) {
    box(red,bx-.28,deck+.607,bz+k*.72,.078,.39,.087);
    for(const s of [-1,1]) {
      box(wood,bx+s*.224,deck+.204,bz+k*.68,.078,.408,.086);
      box(patina,bx+s*.224,deck+.032,bz+k*.68,.092,.064,.099);
    }
  }
  solid(bx,bz,.31,.822);
  const instrument=createInstrument({...options,isEn:options.en});
  instrument.root.position.set(X,top,dz);
  const interactive:Interaction[]=[
    {id:'instrument',kind:'instrument',position:new V(X+.134,top+.26,dz),approach:new V(X,deck,dz+1.46),
      label:'拨动听山仪',labelEn:'Play the ridge harmonics',radius:2.36,meshes:[instrument.root],activate:instrument.open},
    {id:'shore',kind:'print',position:new V(X-.869,top+.19,dz+.018),approach:new V(X-.82,deck,dz+1.28),
      label:'翻看《骑往海边》',labelEn:'A ride to the sea',radius:2.13,meshes:[frame],activate:()=>options.onPost('游记/骑往海边')},
    {id:'listening-seat',kind:'bench',position:new V(bx,deck+.51,bz),approach:new V(bx+1.20,deck,bz),
      label:'凭栏听山',labelEn:'Sit by the railing',radius:2.07,meshes:[bench],sitPosition:new V(bx,deck+.525,bz),sitYaw:-1.79}
  ];
  furniture.interactions.push(...interactive);
  // Bake by region so the whole pavilion can leave the frustum at the bend.
  for(const g of [span,room,details,bench]) batch(g);
  root.add(plume,frame,bench,instrument.root);
  const rocks=growCliff(root,surfaces,base,coarse,east);
  const glow=new THREE.PointLight(0xffb456,0,6.8,1.75);
  glow.position.set(X,deck+2.25,Z+.16);scene.add(glow);
  let lastLight=-1;
  return {
    update(time:number,eye:THREE.Vector3,night:number,reduced:boolean){
      const d2=(eye.x-X)**2+(eye.z-Z)**2;
      const near=d2<(coarse?13:19)**2;
      details.visible=frame.visible=instrument.root.visible=near;
      plume.visible=!reduced && d2<23;
      if(plume.visible) {
        for(let i=0;i<vapor.count;i++) {
          const f=(time*.53+i*.783)%1;
          vapor.setXYZ(i,Math.sin(f*6+time*2)*f*.042+Math.cos(i)*.009,f*.281,.024*Math.cos(f*9+time+i*.05)*f);
        }
        vapor.needsUpdate=true;
      }
      if(near)instrument.update(time,reduced);
      chime.rotation.z=reduced ? 0 : Math.sin(3.2*time)*(.027+.095*Math.max(0,Math.sin(.48*time))**6);
      if(time!==lastLight || reduced) {
        lastLight=time; const flicker=reduced?0:.033*Math.sin(time*5)*Math.sin(time*8.7);
        light.emissiveIntensity=.59+.52*night+flicker;
        glow.intensity=(.67+night*5.38)*(1+flicker);
      }
      rocks.update(time,reduced);
    },
    dispose(){
      disposed=true;rocks.dispose();instrument.root.removeFromParent();instrument.dispose();
      glow.removeFromParent();glow.dispose();root.removeFromParent();
      root.traverse(o=>{
        if(o instanceof THREE.InstancedMesh)o.dispose();
        if(o instanceof THREE.Mesh || o instanceof THREE.Points)o.geometry.dispose();
      });
      materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
    }
  };
}

// Trim just the planted bank under the floorboards. Work in world metres,
// including GLB meshes with normalized, quantized positions and a scaled parent.
function openLanding(root:THREE.Group) {
  root.updateWorldMatrix(true,true);
  const p=new V(), inverse=new THREE.Matrix4();
  root.traverse(mesh=>{
    if(!(mesh instanceof THREE.Mesh) || mesh instanceof THREE.InstancedMesh || Array.isArray(mesh.material)) return;
    const bank=mesh.parent?.name || '';
    const fallback=/mountain-surface-(?:ground|stone|darkStone)/.test(mesh.material.name);
    if(!fallback && !/^Garden_(?:soil|sheltered|bank|orchids|cymbidium|cliff)/.test(bank))return;
    const position=mesh.geometry.getAttribute('position');
    inverse.copy(mesh.matrixWorld).invert();
    let dirty=false;
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      if(p.x>-12.91 || p.x< -16 || p.y<.17 || p.y>1.9 ||
        p.z>6.53 || p.z<(p.x> -14.02?3.36:4.34)) continue;
      p.y=.17;
      p.applyMatrix4(inverse);position.setXYZ(i,p.x,p.y,p.z);dirty=true;
    }
    if(dirty){position.needsUpdate=true;mesh.geometry.computeBoundingSphere();}
  });
}
