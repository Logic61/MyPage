import * as THREE from 'three';
import { batch, joinery, panelTexture } from './joinery';
import { LANTERN_FLOOR as floor, LANTERN_HOUSE as plan } from './hall-terrace';
import type { LanternOptions } from './lantern-house';
import type { Finishes } from './lantern-finishes';
import type { OpenCabinet } from './piano-case';

export interface TravelPrint { key:string; index:number; title:string; date:string; src:string }
const V=THREE.Vector3;

/** The four pinned prints and the glass slide tray share the same photographs.
 * The catalogue describes the negatives, never an unpublished post or folder. */
export function buildPrintCabinet(parent:THREE.Group,m:Finishes,options:LanternOptions,prints:TravelPrint[],open:OpenCabinet) {
  const x=plan.x-4.96,z=plan.z-.14;
  const side=new THREE.Group(), desk=new THREE.Group(), pinboard=new THREE.Group(),seat=new THREE.Group();
  side.name='行旅 · the print cabinet';desk.name='行旅 · albums';pinboard.name='行旅 · clothesline';
  seat.name='照影轩 · corner bench';
  side.add(desk,pinboard);
  parent.add(side,seat);
  side.position.set(x,floor,z);side.rotation.y=Math.PI/2;
  const signs=[-1,1];
  const {red,wood,ink,silk,ebony,gold}=m;
  const paper=m.keep(new THREE.MeshStandardMaterial({color:0xf3e7c9,roughness:.87}));
  const {block,cylinder,turned,dowel}=joinery(desk);
  const {environment,furniture}=options;
  const solid=(x:number,z:number,halfX:number,halfZ:number)=>environment.colliders.push({x,z,halfX,halfZ});
  block(wood,0,.481,0,2.46,.624,.718,.018);
  block(red,0,.828,0,2.594,.087,.818,.018);
  block(ebony,0,.776,0,2.525,.039,.766,.007);
  block(red,0,.177,0,2.526,.081,.769,.011);
  for(const k of signs) for(const s of signs) {
    const x=k*1.126,z=s*.284;
    block(wood,x,.097,z,.125,.194,.124,.01);
    block(m.patina,x,.013,z,.132,.026,.131,.004);
  }
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const x=i*.796,y=.489+j*.182;
    block(ebony,x,y,.361,.779,.17,.026,.007);
    block(wood,x,y,.377,.716,.139,.012,.004);
    for(const sign of signs){
      cylinder(gold,x+.225*sign,y,.396,.031,.018,10).rotation.x=Math.PI/2;
      const ring=joinery(desk).put(gold,new THREE.TorusGeometry(.028,.004,5,12),x+.225*sign,y-.022,.413);
      ring.rotation.x=-.22;
    }
  }
  // Open book with a stitched central fold, coloured cloth corners and two
  // small prints. The covers overhang the cream leaves by seven millimetres.
  const bookZ=.081,coverY=.889;
  for(const s of signs){
    const u=s*.168;
    block(ink,u,coverY,bookZ,.336,.033,.449,.008);
    block(paper,u,coverY+.035,bookZ,.324,.043,.43,.005);
    for(const dz of [-.14,-.07,0,.07,.14])dowel(wood,new V(-.016,.948,bookZ+dz),new V(.016,.948,bookZ+dz),.003,6);
  }
  for(const k of signs) {
    const x=k*.804;
    if(k<0)for(let j=0;j<4;j++){
      const y=.899+j*.055;
      block(paper,x,y,.016,.317,.049,.391,.006).rotation.y=j*.017;
      block(j%2?red:ink,x,y+.025,.016,.335,.009,.409,.003).rotation.y=j*.017;
      block(paper,x+.103,y+.031,-.056,.047,.003,.195);
    }
    // Two rails, supported by brass hooks sunk into the timber backing.
    block(wood,k*1.173,1.524,-.29,.073,1.353,.079,.008);
    turned(gold,k*1.173,2.191,-.29,[[.039,0],[.058,.029],[.031,.065],[0,.072]],8);
    for(const y of [1.516,2.071]){
      dowel(gold,new V(1.173*k,y,-.30),new V(1.173*k,y,-.205),.016,8);
    }
  }
  // A folding photograph stand takes the place of the right-hand pile of books.
  // Its ledge clears the desk and the top lies below the two hanging prints.
  const easel=new THREE.Group();
  easel.name='留影 · folding frame';
  side.add(easel);
  easel.position.set(.819,1.018,.05);easel.rotation.set(-.905,-.073,0);
  const casework=joinery(easel);
  casework.block(ebony,0,0,0,.518,.36,.035,.008);
  casework.block(gold,0,0,.018,.491,.331,.004,.0018);
  casework.block(wood,0,0,.022,.483,.323,.006,.002);
  const boardArt=m.image(panelTexture(960,600,ctx=>{
    ctx.fillStyle='#f4e7ca';ctx.fillRect(0,0,960,600);
  }));
  const small=m.keep(new THREE.MeshStandardMaterial({
    color:0xfff9ee,roughness:.68,map:boardArt,emissive:0xfff4d3,emissiveMap:boardArt,emissiveIntensity:.23,
  }));
  casework.put(small,new THREE.PlaneGeometry(.4512,.282),0,0,.026);
  const feet:THREE.Mesh[]=[];
  for(const k of signs){
    const u=.819+.118*k;
    dowel(gold,new V(u,.879,-.11),new V(u,1.086,-.056),.009,8);
    block(ebony,u,.887,.19,.054,.03,.078,.006);
    feet.push(casework.block(gold,.118*k,-.164,.005,.046,.033,.044,.003));
  }
  // The brass tabs rotate separately from the frame to support its lower edge.
  const clips=new THREE.Group();
  for(const clip of feet)clips.add(clip);
  batch(easel);easel.add(clips);
  furniture.interactions.push({id:'impression',kind:'print',position:new V(x+.071,floor+1.038,z-.819),
    approach:new V(x+1.204,floor,z-.807),label:'相框 · 看一张山色',labelEn:'Look at the framed print',
    radius:2.32,meshes:[easel]});
  function mount(image:HTMLImageElement){
    const canvas=boardArt.image as HTMLCanvasElement,ctx=canvas.getContext('2d');
    if(!ctx)return;
    const portrait=image.naturalHeight>image.naturalWidth;
    const scale=portrait?Math.min(566/image.naturalWidth,921/image.naturalHeight):Math.min(921/image.naturalWidth,566/image.naturalHeight);
    const w=scale*image.naturalWidth,h=scale*image.naturalHeight;
    // Hinge the easel to accept a vertical print. Keep the lower edge on
    // the stand and leave enough room to reach the pinned photographs.
    easel.rotation.z=portrait?Math.PI/2:0;
    easel.scale.setScalar(portrait?.84:1);
    easel.position.set(.819,portrait?1.039:1.018,portrait?.028:.05);
    clips.rotation.z=-easel.rotation.z;
    for(const clip of feet)clip.position.y=portrait?-.244:-.164;
    ctx.save();
    ctx.fillStyle='#f5e9cf';ctx.fillRect(0,0,960,600);
    ctx.translate(480,300);
    if(portrait)ctx.rotate(Math.PI/2);
    ctx.drawImage(image,-w/2,-h/2,w,h);
    ctx.restore();
    boardArt.needsUpdate=true;
  }
  const board=joinery(pinboard);
  for(const y of [1.516,2.071]){
    const curve=new THREE.QuadraticBezierCurve3(new V(-1.173,y,-.212),new V(.09,y-.127,-.212),new V(1.173,y,-.212));
    board.put(ebony,new THREE.TubeGeometry(curve,20,.006,4),0,0,0);
  }
  const sheets:THREE.MeshStandardMaterial[]=[];
  const pins:THREE.Group[]=[];
  const approach=new V(x+1.616,floor,z);
  for(const [i,print] of prints.slice(0,4).entries()){
    const cx=i%2?.557:-.557, cy=i<2?1.821:1.266;
    const mount=new THREE.Group();side.add(mount);
    mount.name='行旅 · '+print.title;
    mount.position.set(cx,cy,-.192);
    mount.rotation.z=[-.024,.046,.018,-.022][i];
    const g=joinery(mount);
    const face=m.keep(new THREE.MeshStandardMaterial({roughness:.82,color:0xfff7ea,emissive:0xfff7ea,emissiveIntensity:0}));
    sheets.push(face);
    g.block(paper,0,0,0,.562,.451,.011,.003);
    g.put(face,new THREE.PlaneGeometry(.515,.356),0,.025,.006);
    const title=m.image(panelTexture(768,73,ctx=>{
      ctx.fillStyle='#f2e6c9';ctx.fillRect(0,0,768,73);ctx.fillStyle='#4b372c';ctx.textBaseline='middle';
      ctx.font='37px "Cloudrest Inscription", KaiTi, SimSun, serif';ctx.fillText(print.title,8,39,430);
      ctx.textAlign='right';ctx.font='29px Georgia,serif';ctx.fillText(print.date,753,39);
    }));
    const label=m.keep(new THREE.MeshStandardMaterial({map:title,emissive:0xfff5e1,emissiveMap:title,emissiveIntensity:.061}));
    g.put(label,new THREE.PlaneGeometry(.527,.05),0,-.187,.0062);
    for(const d of signs){
      g.block(red,d*.177,.209,.004,.043,.094,.037,.004);
      g.block(gold,d*.177,.212,.022,.043,.011,.005);
    }
    if(i<2) {
      const shot=new THREE.Mesh(new THREE.PlaneGeometry(.264,.194),face);
      shot.rotation.set(-Math.PI/2,0,.081*(i?1:-1));
      shot.position.set(i?.17:-.17,.948,bookZ);
      desk.add(shot);
    }
    batch(mount);pins.push(mount);
    furniture.interactions.push({id:'print-'+print.key,kind:'print',position:new V(x-.17,floor+cy,z-cx),
      approach:new V(x+1.36,floor,z-cx),label:'看相片 · '+print.title,labelEn:'See the prints · '+print.title,
      radius:2.65,meshes:[mount],activate:()=>open('album',print.key+'/'+print.index)});
  }
  solid(x,z,.416,1.30);
  furniture.interactions.push({id:'album',kind:'print',position:new V(x+.072,floor+.927,z),approach,
    label:'翻开行旅册',labelEn:'Open the travel album',radius:2.51,meshes:[desk,pinboard],activate:()=>open('album')});
  const bx=plan.x-3.81,bz=plan.z-3.046;
  const bench=joinery(seat);
  bench.block(wood,bx,floor+.413,bz,1.723,.106,.58,.017);
  bench.block(ink,bx,floor+.476,bz,1.621,.064,.541,.028);
  bench.block(red,bx,floor+.769,bz-.248,1.739,.106,.077,.011);
  for(const k of signs) {
    bench.block(red,bx+k*.755,floor+.618,bz-.245,.081,.393,.072,.007);
    for(const v of signs)bench.block(wood,bx+k*.728,floor+.189,bz+.213*v,.099,.4,.098,.01);
  }
  solid(bx,bz,.858,.294);
  furniture.interactions.push({id:'window-seat',kind:'bench',position:new V(bx,floor+.501,bz),
    approach:new V(bx,floor,bz+1.054),label:'在窗下坐坐',labelEn:'Sit by the window',radius:2.1,
    meshes:[seat],sitPosition:new V(bx,floor+.509,bz+.068),sitYaw:-2.225});
  for(const g of [seat,desk,pinboard])batch(g);
  let loaded=false;
  function update(near:boolean){
    pinboard.visible=near;
    pins.forEach(g=>g.visible=near);
    if(!near||loaded)return;
    loaded=true;
    sheets.forEach((p,i)=>m.load(prints[i].src,t=>{
      // Centre an image without changing its aspect ratio.
      const aspect=t.image.width/t.image.height,target=.515/.356;
      if(aspect>target)t.repeat.x=target/aspect; else t.repeat.y=aspect/target;
      t.offset.set((1-t.repeat.x)/2,(1-t.repeat.y)/2);
      p.map=p.emissiveMap=t;p.emissiveIntensity=.256;p.needsUpdate=true;
    }));
  }
  return {update,mount};
}
