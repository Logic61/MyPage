import * as THREE from 'three';
import { joinery, batch, panelTexture } from './joinery';
import { LANTERN_FLOOR as floor, LANTERN_HOUSE as plan } from './hall-terrace';
import type { LanternOptions } from './lantern-house';
import type { Finishes } from './lantern-finishes';
import type { OpenCabinet } from './piano-case';
import type { TravelPrint } from './print-cabinet';
import type { Interaction } from './types';

const V=THREE.Vector3;
const {x:X,z:Z}=plan;
const deskZ=Z+.69, wallZ=Z-3.39, top=.862, beamY=top+.326;
const signs=[-1,1];

function projector(parent:THREE.Group,m:Finishes) {
  const desk=new THREE.Group(), tray=new THREE.Group(), arm=new THREE.Group(), play=new THREE.Group(), booklet=new THREE.Group(), root=new THREE.Group();
  desk.name='幻灯 · housing and condenser'; tray.name='幻灯 · slide carrier';arm.name='幻灯 · brass crank';
  parent.add(root);root.add(desk,tray,arm,play,booklet);root.position.set(X,floor,deskZ);
  const {wood,gold,ebony,red,ink,patina}=m;
  const {block,cylinder,turned,dowel,put}=joinery(desk);
  const glass=m.keep(new THREE.MeshStandardMaterial({color:0x526c6e,emissive:0xffdc96,roughness:.138,metalness:.31}));
  const ember=m.keep(new THREE.MeshStandardMaterial({color:0xdb6634,emissive:0xff7828}));
  // Frame, apron and stretchers. Solid feet under the toe-kicks.
  block(wood,0,top-.058,0,1.711,.116,.831,.024);
  block(red,0,top-.13,0,1.63,.032,.778,.008);
  block(ebony,0,top-.169,0,1.601,.057,.763,.006);
  for(const k of signs) {
    block(red,k*.722,.211,0,.057,.072,.665,.009);
    block(wood,0,.598,.318*k,1.526,.154,.088,.008);
    block(wood,.719*k,.598,0,.096,.154,.664,.008);
    for(const s of signs) {
      const x=.722*k,z=.302*s;
      block(wood,x,.329,z,.11,.658,.114,.009);
      block(patina,x,.042,z,.122,.085,.128,.006);
      block(gold,x,.074,z,.124,.009,.131);
      cylinder(gold,.59*k,.593,s*.366,.014,.011,8).rotation.x=Math.PI/2;
    }
  }
  block(red,0,.258,0,1.425,.074,.057,.008);
  // Lantern body in lacquered sheet metal. A double-sleeved objective
  // focuses towards -Z. The rear has a vented door and a small inspection port.
  block(ebony,0,top+.046,0,.588,.084,.689,.021);
  block(gold,0,top+.087,.014,.504,.015,.601,.004);
  block(ink,0,top+.286,.046,.415,.384,.486,.016);
  for(const k of signs){
    for(const s of signs)block(gold,k*.206,top+.291,.048+s*.239,.013,.393,.016,.002);
    block(patina,k*.211,top+.279,.071,.019,.269,.374,.005);
    for(let i=0;i<8;i++)block(ink,k*.222,top+.286,.068+(i-3.5)*.041,.015,.221,.029,.003);
    block(red,k*.214,top+.178,.064,.022,.029,.387,.004);
    for(const s of signs)block(gold,k*.197,top+.129,s*.294,.061,.043,.027,.004);
  }
  block(ebony,0,top+.489,.043,.471,.046,.526,.012);
  block(patina,0,top+.515,.043,.431,.024,.508,.006);
  turned(ink,0,top+.524,.077,[[.162,0],[.148,.036],[.096,.075],[.094,.119],[.096,.123],[.093,.136],[.091,.161],[0,.161]],20);
  for (const t of [.543,.614,.644])cylinder(gold,0,top+t,.077,t===.543?.16:.099,.012,20);
  for(let i=0;i<14;i++){
    const a=i*Math.PI/7;
    cylinder(ebony,.076*Math.cos(a),top+.697,.077+.076*Math.sin(a),.01,.049,6);
  }
  cylinder(gold,0,top+.723,.077,.132,.025,24);
  cylinder(ink,0,top+.747,.077,.104,.023,24);
  cylinder(patina,0,top+.281,.299,.162,.023,24).rotation.x=Math.PI/2;
  cylinder(gold,0,top+.281,.313,.132,.018,24).rotation.x=Math.PI/2;
  cylinder(ebony,0,top+.281,.323,.121,.011,24).rotation.x=Math.PI/2;
  cylinder(ember,0,top+.281,.332,.109,.009,24).rotation.x=Math.PI/2;
  for(let i=-3;i<=3;i++){
    const y=i*.027;
    block(ink,0,top+.281+y,.341,2*Math.sqrt(.121**2-y*y),.015,.018,.002).rotation.x=.47;
  }
  for(const k of signs){
    dowel(gold,new V(k*.148,top+.39,.296),new V(k*.148,top+.451,.296),.017,12);
    cylinder(gold,k*.173,top+.235,.307,.022,.027,12).rotation.x=Math.PI/2;
  }
  dowel(ebony,new V(-.147,top+.453,.296),new V(.147,top+.453,.296),.019);
  for(const [z,r,h,finish] of [[-.238,.154,.066,gold],[-.307,.139,.064,ebony],[-.386,.106,.141,gold],
    [-.462,.118,.023,patina],[-.511,.112,.078,gold],[-.552,.123,.021,gold],[-.564,.098,.011,glass]] as const){
    const lens=cylinder(finish,0,beamY,z,r,h,28);
    lens.rotation.x=Math.PI/2;
  }
  for(let i=0;i<13;i++)block(patina,.108,beamY,-.338-i*.008,.009,.042,.004);
  const lens=put(glass,new THREE.SphereGeometry(.089,22,14),0,beamY,-.569);
  lens.scale.z=.143;
  for(const k of signs){
    block(gold,.143*k,top+.172,-.315,.019,.234,.041,.004);
    dowel(gold,new V(k*.145,top+.071,-.315),new V(k*.143,beamY,-.405),.009);
  }
  // Five inset slide slots beside the condenser and a little hand crank.
  const slot=joinery(tray);
  slot.block(wood,.552,top+.093,.014,.383,.177,.531,.012);
  slot.block(ebony,.552,top+.175,.014,.334,.02,.454,.004);
  for(let i=0;i<5;i++){
    const z=.16-.078*i,y=top+.168+.014*i;
    slot.block(red,.552,y,z,.256,.201,.019,.003).rotation.x=-.06;
    slot.block(ink,.552,y,z+.011,.184,.132,.012).rotation.x=-.06;
    slot.block(gold,.552,y+.081,z+.017,.059,.016,.005);
  }
  slot.block(ink,.559,top+.092,.282,.277,.114,.015,.006);
  slot.block(gold,.559,top+.092,.29,.26,.092,.011,.003);
  slot.cylinder(patina,.534,top+.094,.308,.033,.058,16).rotation.x=Math.PI/2;
  arm.position.set(.534,top+.094,.343);
  const handle=joinery(arm);
  handle.block(gold,.043,0,0,.139,.027,.026,.006);
  handle.cylinder(ebony,.105,0,.047,.023,.085,14).rotation.x=Math.PI/2;
  handle.cylinder(gold,.105,0,.094,.022,.017,14).rotation.x=Math.PI/2;
  // A narrow paper band on the case ties it to the visitor's real programme.
  block(ebony,-.54,top+.043,.02,.353,.086,.493,.008);
  block(wood,-.54,top+.091,.02,.359,.023,.489,.007);
  const t=m.image(panelTexture(336,452,c=>{
    c.fillStyle='#e7d4ac';c.fillRect(0,0,336,452);
    c.strokeStyle='#846546';c.lineWidth=3;c.strokeRect(13,14,310,423);
    c.fillStyle='#3a342b';c.textAlign='center';c.textBaseline='middle';
    c.font='77px "Cloudrest Inscription", KaiTi, serif';[...'映影录'].forEach((ch,i)=>c.fillText(ch,168,88+94*i));
    c.fillStyle='#993b2e';c.fillRect(71,343,194,2);
    c.font='25px Georgia, serif';c.fillText('Fallen_Bird',168,386);
  }));
  const paper=m.keep(new THREE.MeshStandardMaterial({map:t,emissive:0xffedcd,emissiveMap:t,emissiveIntensity:.184}));
  booklet.name='映影录 · separate film booklet';
  joinery(booklet).put(paper,new THREE.PlaneGeometry(.31,.43),-.54,top+.104,.02).rotation.x=-Math.PI/2;
  // A separate, reachable control on the visitor's edge of the projector.
  // The icon and the housing both play. Only the separate booklet browses films.
  play.name='放映 · brass play switch';
  play.position.set(-.408,top+.038,.331);
  const button=joinery(play);
  button.cylinder(ebony,0,.005,0,.114,.026,24);
  button.cylinder(gold,0,.025,0,.102,.022,24);
  button.cylinder(ink,0,.039,0,.087,.016,24);
  const triangle=new THREE.Shape();
  triangle.moveTo(-.034,-.047);triangle.lineTo(.051,0);triangle.lineTo(-.034,.047);triangle.closePath();
  const mark=m.keep(new THREE.MeshStandardMaterial({color:0xffd286,emissive:0xab6220,emissiveIntensity:.48,roughness:.42,side:THREE.DoubleSide}));
  button.put(mark,new THREE.ShapeGeometry(triangle),0,.048,0).rotation.x=-Math.PI/2;
  for(const group of [desk,tray,arm,play])batch(group);
  return {desk,tray,arm,play,booklet,glass,ember};
}

/** A retractable silk blind is also the window. Its lower roller follows
 * the cloth, while the visible UVs reveal the full image from the top. */
function buildRoller(parent:THREE.Group,m:Finishes) {
  const housing=new THREE.Group(),weight=new THREE.Group();
  housing.name='云窗 · blind supports';weight.name='云窗 · weighted lower roller';
  parent.add(housing,weight);
  const rail=joinery(housing),rod=joinery(weight);
  const y=floor+2.828,z=wallZ;
  for (const k of signs) {
    rail.block(m.wood,X+1.915*k,y+.035,z,.078,.402,.329,.014);
    rail.cylinder(m.gold,X+1.901*k,y,z,.105,.113,16).rotation.z=Math.PI/2;
    rail.cylinder(m.gold,X+1.831*k,y,z,.105,.039,16).rotation.z=Math.PI/2;
    rod.cylinder(m.gold,X+1.829*k,0,z+.014,.042,.086,12).rotation.z=Math.PI/2;
    rod.cylinder(m.ebony,X+1.906*k,0,z+.014,.046,.094,12).rotation.z=Math.PI/2;
  }
  rail.cylinder(m.ebony,X,y,z,.087,3.681,20).rotation.z=Math.PI/2;
  rail.cylinder(m.silk,X,y,z,.088,3.58,20).rotation.z=Math.PI/2;
  rod.cylinder(m.wood,X,0,z+.014,.034,3.68,16).rotation.z=Math.PI/2;
  const cordX=X+1.873;
  for(const d of signs)rail.cylinder(m.gold,cordX+d*.023,y-.732,z+.09,.005,1.521,5);
  rail.turned(m.gold,cordX,y-1.51,z+.09,[[.034,0],[.063,.05],[.046,.093],[.016,.113],[0,.119]]);
  rail.put(m.patina,new THREE.TorusGeometry(.112,.015,8,28),cordX,y-1.354,z+.09);
  rail.cylinder(m.gold,cordX,y-1.321,z+.09,.022,.185,10);
  rail.turned(m.red,cordX,y-1.492,z+.09,[[.002,-.219],[.037,-.217],[.011,-.044],[.026,-.033],[.017,0]]);
  const mat=m.keep(new THREE.MeshStandardMaterial({color:0xfff1cb,roughness:1,emissive:0xffe9c2,side:THREE.DoubleSide}));
  const cloth=new THREE.Mesh(new THREE.PlaneGeometry(3.57,2.11,32,16),mat);
  const points=cloth.geometry.getAttribute('position');
  for(let i=0;i<points.count;i++){
    const x=points.getX(i);
    points.setZ(i,.009*Math.sin(x*12)+.004*Math.sin(x*25+1.1));
  }
  cloth.geometry.computeVertexNormals();
  cloth.name='云窗 · lantern silk';cloth.receiveShadow=true;parent.add(cloth);
  batch(housing);batch(weight);
  return {housing,weight,cloth,mat,y,z};
}

function lightCone(parent:THREE.Group,m:Finishes){
  const a=deskZ-.58,b=wallZ+.048;
  const points:number[]=[];
  for(const [w,h,y,z] of [[.086,.064,beamY,a],[1.72,.98,1.764,b]]) {
    for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]])points.push(X+dx*w,floor+y+dy*h,z);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setIndex([0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]);
  const strength={value:0};
  const projection=m.keep(new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
    uniforms:{exposure:strength},
    vertexShader:`varying float path;
      void main() {
        path=clamp((${a.toFixed(3)}-position.z)/${(a-b).toFixed(3)},0.,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying float path; uniform float exposure;
      void main() {
        float f=.028+.129*exp(-7.*path);
        gl_FragColor=vec4(1.,.765,.476,exposure*f);
      }`,
  }));
  const rays=new THREE.Mesh(g,projection);
  rays.frustumCulled=false;rays.userData.ignoreInteractionRay=true;rays.userData.ignoreAmbientOcclusion=true;
  rays.name='幻灯 · projected light';parent.add(rays);
  return {rays,strength};
}

export function buildLantern(parent:THREE.Group,m:Finishes,options:LanternOptions,prints:TravelPrint[],open:OpenCabinet){
  const {environment,furniture}=options;
  const {desk,tray,arm,play,booklet,glass,ember}=projector(parent,m);
  const {housing,weight,cloth,mat,y,z}=buildRoller(parent,m);
  const silkTint=mat.color.clone();
  const {rays,strength}=lightCone(parent,m);
  environment.colliders.push({x:X,z:deskZ,halfX:.859,halfZ:.441});
  const negative=m.image(panelTexture(1536,904,ctx=>{
    ctx.fillStyle='#e4d6b9';ctx.fillRect(0,0,1536,904);
  }));
  mat.map=mat.emissiveMap=negative;
  let i=prints.length-1, goal=false,touched=false;
  let plate=prints[i];
  let clothPos=-1,crank=0,turn=0,lastTime=-1,revision=0,selected=-1;
  let shutter=1,prepared:THREE.Texture|undefined,printed=false;
  let filmMode=false,rollUp:(()=>void)|undefined;
  const album=new Map<number,THREE.Texture>();
  const approach=new V(X,floor,deskZ+1.441);
  const printOnSilk=(photo?:Pick<THREE.Texture,'image'>,sheet=prints[i])=>{
    const ctx=(negative.image as HTMLCanvasElement).getContext('2d');
    if(!ctx)return;
    ctx.fillStyle='#e4d6b9';ctx.fillRect(0,0,1536,904);
    if(sheet&&photo){
      const r=(photo.image.naturalWidth||photo.image.width)/(photo.image.naturalHeight||photo.image.height);
      const w=Math.min(1216,822*r),h=w/r;
      ctx.drawImage(photo.image,54+(1216-w)/2,452-h/2,w,h);
      ctx.lineWidth=3;ctx.strokeStyle='#927647';ctx.strokeRect(27,23,1482,858);
      ctx.fillStyle='#34352c';ctx.textAlign='center';ctx.textBaseline='middle';
      const label=sheet.title, chinese=/[\u4e00-\u9fff]/.test(label);
      if(chinese) {
        const size=Math.min(95,540/label.length);ctx.font=size+'px "Cloudrest Inscription", KaiTi, SimSun, serif';
        [...label].forEach((ch,j)=>ctx.fillText(ch,1392,351+(j-label.length/2+.5)*size*1.18));
      } else {
        ctx.save();ctx.translate(1380,342);ctx.rotate(Math.PI/2);ctx.font='64px Georgia, serif';
        ctx.fillText(label,0,0,490);ctx.restore();
      }
      ctx.font='23px Georgia, serif';ctx.fillText(sheet.date,1393,683,183);
      ctx.lineWidth=4;ctx.strokeStyle='#af4c2c';ctx.strokeRect(1354,721,74,76);
      ctx.fillStyle='#ac5032';ctx.font='54px "Cloudrest Inscription", KaiTi, serif';ctx.fillText('影',1391,761);
    }
    negative.needsUpdate=true;
  };
  function expose(){
    selected=i;
    prepared=undefined;
    const current=++revision,source=prints[i];
    if(!source){printOnSilk();printed=false;return;}
    if(album.has(i)){prepared=album.get(i);return;}
    const key=i;
    // Keep the old negative in the gate until the next plate has arrived.
    // A slow connection must never turn the window into a white flash.
    m.load(source.src,t=>{
      album.set(key,t);
      if(current===revision)prepared=t;
    },false);
  }
  function toggle() { touched=true;goal=!goal;if(!goal){filmMode=false;rollUp?.();} }
  function showPlate(){
    if(plate&&options.showSlides)options.showSlides(plate.key+'/'+plate.index);
    else toggle();
  }
  const shade:Interaction={id:'silk',kind:'print',position:new V(X+1.873,floor+1.373,wallZ+.09),
    approach:new V(X+1.508,floor,wallZ+1.473),label:'放下绢幕',labelEn:'Lower the blind',radius:3.05,
    meshes:[housing,weight],activate:toggle};
  // The brass pull still raises the blind. The picture itself is a much
  // larger target, reachable even from the other side of the projector.
  const picture:Interaction={...shade,id:'silk-picture',position:new V(X,floor+1.773,z+.015),
    meshes:[cloth],radius:6.8,activate:()=>{if(goal)showPlate();else toggle();}};
  const carousel:Interaction={id:'slides',kind:'instrument',position:new V(X+.537,floor+top+.185,deskZ+.214),
    approach:new V(X+.61,floor,deskZ+1.451),label:'转动幻灯片匣',labelEn:'Turn the slide carrier',radius:2.21,
    meshes:[tray,arm],activate:()=>{
      touched=true;
      if(goal&&prints.length)i=(i+1)%prints.length;
      plate=prints[i];
      turn+=Math.PI*2;goal=true;
    }};
  furniture.interactions.push({
    id:'projector',kind:'instrument',position:new V(X,floor+top+.33,deskZ+.188),approach,
    label:'播放投影',labelEn:'Play on the silk screen',meshes:[desk],radius:2.664,
    activate:()=>options.playFilm?.()
  },{
    id:'projector-programme',kind:'instrument',position:new V(X-.54,floor+top+.104,deskZ+.02),
    approach:new V(X-.54,floor,deskZ+1.441),
    label:'翻开映影录',labelEn:'Open the film programme',meshes:[booklet],radius:2.44,
    activate:()=>open('projector')
  },{
    id:'projector-play',kind:'instrument',position:new V(X+play.position.x,floor+play.position.y+.044,deskZ+play.position.z),
    approach:new V(X+play.position.x,floor,deskZ+1.441),
    label:'播放投影',labelEn:'Play on the silk screen',meshes:[play],radius:2.44,
    activate:()=>options.playFilm?.()
  },carousel,shade,picture);
  // A viewing position, separate from the crank and the roller. In portrait
  // the visitor needs to step further back to see the two edges of the silk.
  const projection:Interaction={...shade,id:'projection',label:'照影轩的绢幕',labelEn:'the silk screen',
    activate:showPlate,position:new V(X,floor+1.79,wallZ),approach:new V(X,floor,deskZ-1.252)};
  function placeViewer(aspect:number){
    const at=projection.approach!;
    const side=aspect<1.12;
    at.x=side?X-1.66:X;
    at.z=side?deskZ+2.294:deskZ-1.252;
  }
  function project(sheet:TravelPrint,image:HTMLImageElement,aspect:number){
    filmMode=false;
    placeViewer(aspect);
    // An explicit selection overrides even a slower in-flight slide.
    // Use the decoded same-origin print and a single reusable canvas.
    ++revision;
    prepared=undefined;
    touched=goal=true;
    plate=sheet;
    i=selected=prints.findIndex(p=>p.key===sheet.key);
    printOnSilk({image},sheet);
    printed=true;shutter=.12;turn=crank+Math.PI*2;
  }
  function projectFilm(aspect:number){
    filmMode=true;
    touched=goal=true;
    turn+=Math.PI*2;
    shutter=1;
    ++revision;
    prepared=undefined;
    placeViewer(aspect);
  }
  function endFilm(){ filmMode=false; }
  function screenReady(){ return clothPos>.82&&goal; }
  function onRollUp(callback:()=>void){ rollUp=callback; }
  function update(time:number,near:boolean,night:number,reduced:boolean){
    // By day the first view is unframed mountain. At night a single negative
    // is left on the silk. An explicit choice holds for the rest of the visit.
    if(!touched)goal=night>.62;
    const dt=Math.min(.14,Math.max(0,time-lastTime));lastTime=time;
    if(near&&!filmMode&&selected!==i&&goal)expose();
    if(prepared){
      // The shutter closes before the slide changes and opens a little
      // more slowly. A first exposure needs no empty mechanical action.
      shutter=reduced||!printed?0:Math.max(0,shutter-dt*10);
      if(shutter===0){
        printOnSilk(prepared);printed=true;prepared=undefined;
      }
    }else shutter=reduced?1:Math.min(1,shutter+dt*5.8);
    if(clothPos<0||reduced){clothPos=goal?1:0;crank=turn;}
    else{
      clothPos=THREE.MathUtils.clamp(clothPos+(goal?1:-1)*dt*1.31,0,1);
      crank=THREE.MathUtils.damp(crank,turn,7.51,dt);
    }
    const roll=THREE.MathUtils.smootherstep(clothPos,0,1),extent=.043+.957*roll;
    const open=THREE.MathUtils.smoothstep(roll,.64,1);
    const brightness=open*(reduced?1:THREE.MathUtils.smootherstep(shutter,0,1));
    const lit=filmMode?open:brightness;
    if(filmMode){
      // Keep the silk as a warm, dim backing while the film plays on it.
      mat.emissiveIntensity=.16+.16*lit;
      mat.color.copy(silkTint).multiplyScalar(.34+.12*lit);
    }else{
      mat.emissiveIntensity=.015+brightness*(.7+.215*night);
      mat.color.copy(silkTint).multiplyScalar(reduced?1:.26+.74*shutter);
    }
    cloth.scale.y=extent;
    cloth.position.set(X,y-1.055*extent,z+.015);
    negative.repeat.y=extent;negative.offset.y=1-extent;
    weight.position.y=y-2.11*extent;
    arm.rotation.z=crank;
    rays.visible=near&&lit>.001;
    strength.value=lit*(filmMode?.45+.36*night:.33+.56*night);
    glass.emissiveIntensity=.13+lit*1.6;
    ember.emissiveIntensity=.36+.29*night+.6*lit+(reduced?0:.028*Math.sin(time*3.5));
    shade.label=goal?'卷起绢幕，望山':'放下绢幕';
    shade.labelEn=goal?'Roll up the blind':'Lower the blind';
    picture.label=goal?'放映相片':shade.label;
    picture.labelEn=goal?'View the slides':shade.labelEn;
    carousel.label=goal?'换一张幻灯片':'点亮幻灯';
    carousel.labelEn=goal?'Next slide':'Light the lantern';
  }
  // Frame the actual window beneath a DOM image or cross-origin player.
  // Only paint on entry and resize. The visitor's pose, last negative and
  // hand crank stay put, and an active film never needs a WebGL texture.
  function frame(camera:THREE.PerspectiveCamera,width:number,height:number,render:()=>void){
    if(!(width>0&&height>0))return render();
    const {fov}=camera,eye=camera.position.clone(),rotation=camera.quaternion.clone();
    const old={scale:cloth.scale.y,top:cloth.position.y,bottom:weight.position.y,
      tint:mat.color.clone(),light:mat.emissiveIntensity,rays:rays.visible};
    try{
      const distance=2.80;
      camera.position.set(X,y-1.055,z+.015+distance);
      camera.rotation.set(0,0,0);
      // A 3.43 m wide image leaves a little unlit silk on either side.
      camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(3.43*height/(2*distance*width)));
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      cloth.scale.y=1;cloth.position.y=y-1.055;weight.position.y=y-2.11;
      mat.color.setHex(0x1c1610);mat.emissiveIntensity=0;rays.visible=false;
      render();
    }finally{
      camera.position.copy(eye);camera.quaternion.copy(rotation);camera.fov=fov;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      cloth.scale.y=old.scale;cloth.position.y=old.top;weight.position.y=old.bottom;
      mat.color.copy(old.tint);mat.emissiveIntensity=old.light;rays.visible=old.rays;
    }
  }
  return {update,project,projectFilm,projection,frame,screenReady,endFilm,onRollUp};
}
