import * as THREE from 'three';
import { LANTERN_HOUSE as plan, LANTERN_FLOOR as floor, galleryRiseAt } from './hall-terrace';
import { joinery, panelTexture, batch } from './joinery';
import { tiledRoof, rectangularRing } from './tiled-roof';
import { growCliff } from './listening-rock';
import { lanternFinishes, type Finishes } from './lantern-finishes';
import { buildPiano, type OpenCabinet } from './piano-case';
import { buildLantern } from './magic-lantern';
import { buildPrintCabinet, type TravelPrint } from './print-cabinet';
import type { SurfaceLibrary } from './materials';
import type { Environment, Furnishings } from './types';

export interface LanternOptions {
  scene:THREE.Scene; surfaces:SurfaceLibrary; environment:Environment; furniture:Furnishings;
  base:string; coarse:boolean; en:boolean; signal:AbortSignal;
  open:OpenCabinet; prints:TravelPrint[];showSlides?:(focus:string)=>void;playFilm?:()=>void;
  roll?:import('./roll-desk').UprightRoll;
}

const {x:X,z:Z,halfX:width,halfZ:depth,halfWidth:w}=plan;
const south=Z+depth, north=Z-depth, height=floor+3.26;
const V=THREE.Vector3, sides=[-1,1] as const;
type Solid=(x:number,z:number,halfX:number,halfZ:number)=>void;

function lantern(room:THREE.Group,m:Finishes,x:number,y:number,z:number,r:number,h:number,hanging=false) {
  const {turned,cylinder,block}=joinery(room);
  const n=8;
  turned(m.lamp,x,y,z,[[r*.75,-h*.5],[r,-h*.33],[r,h*.33],[r*.75,h*.5]],n);
  for(const sign of sides){
    cylinder(m.ebony,x,y+sign*h*.485,z,r*.86,r*.26,n);
    cylinder(m.patina,x,y+sign*h*.53,z,r*.93,r*.17,n);
    cylinder(m.gold,x,y+sign*h*.528,z,r*.94,r*.048,n);
  }
  for(let i=0;i<n;i++){
    const a=i*Math.PI/4;
    const at=(t:number,f:number)=>new V(x+Math.sin(a)*r*f,y+h*t,z+Math.cos(a)*r*f);
    const frame=joinery(room);
    frame.dowel(m.ebony,at(-.336,1),at(.336,1),r*.046,6);
    for(const k of sides)frame.dowel(m.ebony,at(.331*k,1),at(.465*k,.8),r*.045,6);
  }
  if(hanging){
    cylinder(m.gold,x,y-h*.63,z,r*.16,h*.14);
    turned(m.red,x,y-h*.72,z,[[.002,-.185],[.03,-.183],[.012,-.041],[.026,-.026],[.018,0]]);
    const from=y+h*.5;
    cylinder(m.ebony,x,(height+from)/2,z,.016,height-from,8);
    cylinder(m.gold,x,from+.025,z,r*.21,.058);
  } else {
    turned(m.patina,x,y+h*.55,z,[[r,.0],[r*1.23,.017],[r*.72,.047],[.036,.082],[.015,.097],[0,.097]],n);
  }
}

/** Rail stiles and stepped stringers meet at actual landing elevations. */
function balustrade(room:THREE.Group,m:Finishes,solid:Solid) {
  const {block,beam,cylinder}=joinery(room);
  const placed=new Set<string>();
  function post(p:THREE.Vector3,lamp=false) {
    const {x,y,z}=p, id=x.toFixed(2)+'/'+z.toFixed(2);
    if(placed.has(id))return;
    placed.add(id);
    block(m.wood,x,y+.403,z,.142,1.1,.142,.009);
    block(m.patina,x,y+.051,z,.175,.14,.175,.008);
    block(m.patina,x,y+.952,z,.17,.107,.17,.007);
    block(m.gold,x,y+.899,z,.172,.013,.172);
    solid(x,z,.082,.082);
    if(lamp){
      cylinder(m.ebony,x,y+1.026,z,.194,.078,8);
      lantern(room,m,x,y+1.26,z,.176,.367);
    } else {
      cylinder(m.gold,x,y+1.021,z,.064,.045,8);
      block(m.patina,x,y+1.044,z,.114,.048,.114,.009);
    }
  }
  return function rail(a:THREE.Vector3,b:THREE.Vector3,count=1,lit=false,skipLast=false) {
    for(let j=0;j<=count;j++){
      const to=a.clone().lerp(b,j/count);
      if(j<count||!skipLast)post(to,!j&&lit);
      if(!j)continue;
      const from=a.clone().lerp(b,(j-1)/count);
      const at=(f:number,h:number)=>from.clone().lerp(to,f).add(new V(0,h,0));
      const mid=at(.5,0);
      solid(mid.x,mid.z,Math.abs(to.x-from.x)/2+.039,Math.abs(to.z-from.z)/2+.039);
      for(const [y,d] of [[.198,.066],[.848,.09],[.728,.037]]) {
        beam(m.wood,at(0,y),at(1,y),d,d,y>.8?.011:0);
      }
      for(const t of [.16,.84]) beam(m.wood,at(t,.2),at(t,.73),.047);
      // Two overlapping open rectangles. The centre stays transparent when seated.
      for (const t of [.31,.69]) {
        const end=t>.5?.84:.16;
        beam(m.red,at(t,.34),at(t,.588),.041);
        for(const h of [.34,.588])beam(m.red,at(t,h),at(end,h),.041);
      }
      beam(m.red,at(.31,.465),at(.69,.465),.037);
      const key=at(.5,.465);block(m.gold,key.x,key.y,key.z,.066,.069,.066).rotation.y=Math.PI/4;
    }
  };
}

function stair(room:THREE.Group,m:Finishes,solid:Solid) {
  const {block,beam}=joinery(room),rail=balustrade(room,m,solid);
  const {landing,flights,riser,tread}=plan;
  function treadBlock(y:number,a:number,b:number,landing=false) {
    // The stone tongue overlaps the old island by 450 mm, proud of its flags.
    const d=a-b, c=landing?m.stone:m.boards[Math.round((1-y)*17)%3];
    block(c,X,y-.113,(a+b)/2,2*w,.226,d,.01);
    if(!landing){
      block(m.wood,X,y-.048,b+.031,w*2+.016,.091,.077,.008);
      for(const k of sides)block(m.gold,X+k*.923,y+.0009,b+.088,.036,.003,.019);
    }
  }
  let y=.30,end:number=landing;
  for(const {edge,count} of flights) {
    if(end>edge) {
      const n=Math.ceil((end-edge)/.47),d=(end-edge)/n;
      for(let i=0;i<n;i++)treadBlock(y+(edge===0?.008:0),end-i*d,end-(i+1)*d,edge===0);
    }
    for(let i=0;i<count;i++){
      y-=riser;
      treadBlock(y,edge-i*tread,edge-(i+1)*tread);
    }
    end=edge-count*tread;
  }
  const n=Math.ceil((end-south)/.36),d=(end-south)/n;
  for(let i=0;i<n;i++)treadBlock(floor,end-i*d,end-(i+1)*d);
  for(const k of sides) {
    const x=X+k*(w-.098);
    const at=(z:number,h=0)=>new V(x,.3+galleryRiseAt(z)+h,z);
    // Start just beyond the stone plinth. Two long rails follow both runs.
    const stops=[.98,.16,-2.01,-3.42,-5.58,south-.115];
    for(let i=1;i<stops.length;i++){
      const a=stops[i-1], b=stops[i];
      rail(at(a),at(b),Math.abs(b-a)>1.88?2:1,i===2||i===5,i<stops.length-1);
      beam(m.wood,at(a,-.294),at(b,-.294),.217,.309,.01);
      beam(m.red,at(a,-.43),at(b,-.43),.241,.066);
    }
    for(const z of [-2.61,-6.19]){
      const top=.3+galleryRiseAt(z)-.21,bottom=z< -4?-3.42:-2.64;
      block(m.wood,x,(top+bottom)/2,z,.21,top-bottom,.21);
      block(m.stone,x,bottom+.26,z,.31,.61,.31);
      for(const direction of sides)beam(m.red,new V(x,top-.87,z),at(z+direction*.78,-.24),.124,.15);
    }
    // Return into the south balustrade without an extra post in the opening.
    rail(at(south-.115),new V(X+k*(width-.132),floor,south-.115),3);
    const edge=X+k*(width-.132);
    rail(new V(edge,floor,south-.115),new V(edge,floor,north+.115),5);
  }
  rail(new V(X-width+.132,floor,north+.115),new V(X+width-.132,floor,north+.115),7);
}

function deck(room:THREE.Group,m:Finishes) {
  const {block,beam}=joinery(room);
  const overlap=.002;
  const widthOfBoard=depth*2/31;
  for(let i=0;i<31;i++) {
    const z=north+widthOfBoard*(i+.5);
    const seam=(i*7%13)/13*3.1-1.55;
    const ends=[-width,-2.56+seam,1.38+seam,width];
    for(let j=1;j<ends.length;j++){
      block(m.boards[(i+3*j+i*j)%3],X+(ends[j]+ends[j-1])/2,floor-.055,z,
        ends[j]-ends[j-1]-overlap,.11,widthOfBoard-overlap,.003);
    }
  }
  block(m.wood,X,floor-.221,Z,width*2,.225,depth*2);
  for(const side of sides){
    block(m.wood,X+side*(width-.091),floor-.309,Z,.205,.415,depth*2+.069,.018);
    block(m.red,X,floor-.303,Z+side*(depth-.103),width*2+.131,.42,.201,.014);
  }
  for(const dx of [-5.56,-2.11,2.11,5.56]) {
    block(m.wood,X+dx,floor-.456,Z,.23,.41,depth*2+.157,.008);
    for(const side of sides) {
      const z=Z+side*3.54, x=X+dx;
      block(m.stone,x,floor-1.103,z,.488,1.42,.488,.025);
      for(const k of sides)beam(m.wood,new V(x,floor-1.041,z),new V(x+k*.69,floor-.312,z),.211,.2);
    }
  }
}

function eaves(room:THREE.Group,details:THREE.Group,m:Finishes,solid:Solid,env:Environment) {
  const {block,cylinder,turned,beam}=joinery(room);
  const px=5.56,pz=3.54,centre=2.11;
  const roof=tiledRoof({name:'照影轩 · lifted eaves',eave:rectangularRing(X,Z,6.5,4.62),
    ridge:rectangularRing(X,Z,2.32,.081),height:height+.146,rise:1.95,lift:.68,tileWidth:.233,gildedVerge:true,detailRadius:22},
    {tile:m.tile,ridge:m.ink,soffit:m.wood,timber:m.red,bronze:m.gold});
  const instances:THREE.Object3D[]=[];
  roof.traverse(part=>{if(part instanceof THREE.InstancedMesh||part.userData.distantTiles)instances.push(part);});
  for(const part of instances)room.parent!.add(part);
  room.add(roof);
  const overheads=env.overheads;
  function underside(x:number,z:number,halfX:number,halfZ:number,bottom:number) {
    overheads.push({x,z,halfX,halfZ,bottom});
  }
  underside(X,Z,6.42,4.52,height-.114);
  function column(x:number,z:number) {
    solid(x,z,.178,.178);
    block(m.stone,x,floor+.071,z,.413,.142,.413,.018);
    turned(m.stone,x,floor+.116,z,[[.18,0],[.21,.048],[.21,.096],[.17,.124],[.15,.143],[.166,.168],[.153,.203],[0,.206]]);
    cylinder(m.red,x,(floor+height)/2+.091,z,.139,height-floor-.191,20);
    for(const y of [floor+.325,height-.43]){
      cylinder(m.patina,x,y,z,.151,.118,20);
      for(const d of sides)cylinder(m.gold,x,y+d*.045,z,.154,.017,20);
    }
    for(const [y,len,thickness] of [[-.293,.45,.119],[-.126,.81,.163],[.036,1.184,.143]]) {
      block(m.wood,x,height+y,z,len,thickness,.283,.011);
      block(m.wood,x,height+y+.046,z,.246,thickness,len,.011);
    }
    for(const sign of sides) for(const axis of [0,1]) {
      const dx=axis*sign,dz=(1-axis)*sign;
      beam(m.red,new V(x,height-.62,z),new V(x+.56*dx,height-.149,z+.56*dz),.123,.143,.01);
      block(m.patina,x+.54*dx,height+.023,z+.54*dz,.22,.126,.21,.009);
    }
  }
  for(const side of sides) {
    const z=Z+side*pz,x=X+side*px;
    for(const dx of [-px,-centre,centre,px])column(X+dx,z);
    for(const dz of [-1.42,1.42])column(x,Z+dz);
    // High tie beams, purlins and braces read from inside as well as outside.
    block(m.wood,X,height-.177,z,2*px+.65,.267,.256,.014);
    block(m.wood,x,height-.185,Z,.255,.258,2*pz+.68,.014);
    block(m.ink,X,height-.304,z,2*px+.49,.078,.221);
    block(m.gold,X,height-.295,z,2*px+.50,.015,.223);
    underside(X,z,px+.2,.146,height-.348);
    underside(x,Z,.14,pz+.21,height-.327);
    const tieX=X+side*centre;
    block(m.wood,tieX,height+.04,Z,.215,.288,7.98,.011);
    block(m.red,tieX,height+.508,Z,.194,.262,4.66,.01);
    block(m.wood,tieX,height+1.098,Z,.182,.233,2.07,.011);
    for(const dz of [-1.83,-.78,.78,1.83]){
      const lower=Math.abs(dz)>1?.18:.632;
      block(m.wood,tieX,height+lower+.159,Z+dz,.193,.482,.175,.007);
    }
    cylinder(m.wood,tieX,height+1.489,Z,.095,.755,12);
    for(const [dz,y,extent] of [[.78,1.26,2.87],[1.91,.69,3.9],[3.38,.214,5.34]]){
      cylinder(m.red,X,height+y,Z+dz*side,.092,2*extent).rotation.z=Math.PI/2;
    }
    for(const k of sides) {
      const lx=X+side*4.88,lz=Z+k*2.57;
      lantern(room,m,lx,floor+2.58,lz,.189,.494,true);
      underside(lx,lz,.216,.216,floor+2.035);
      block(m.wood,lx,height+.044,lz,.099,.124,2.01);
    }
    lantern(room,m,X+side*1.65,floor+2.61,Z+3.84,.227,.52,true);
    underside(X+side*1.65,Z+3.84,.244,.244,floor+2.04);
  }
  cylinder(m.wood,X,height+1.848,Z,.115,4.886).rotation.z=Math.PI/2;
  // The inscription is written on a real recessed board under the south beam.
  const boardZ=Z+pz+.28, y=height-.433;
  block(m.ebony,X,y,boardZ,2.19,.63,.151,.034);
  const title=m.image(panelTexture(1056,260,c=>{
    c.fillStyle='#16302f'; c.fillRect(0,0,1056,260);
    c.strokeStyle='#c5a465'; c.lineWidth=5;
    c.strokeRect(5,5,1046,250);
    c.lineWidth=2;c.strokeRect(15,15,1026,230);
    c.fillStyle='#ffe4a7';c.font='188px "Cloudrest Inscription", STKaiti, KaiTi, "Courtyard Entry", SimSun, serif';
    c.textAlign='center';c.textBaseline='middle';
    // Read in the same direction as the cedar gate and 听山亭.
    [...'照影轩'].forEach((ch,i)=>c.fillText(ch,262+266*i,142));
    c.fillStyle='#c05439';c.fillRect(88,154,37,52);
    c.fillStyle='#f6dbb9';c.font='26px "Cloudrest Inscription", KaiTi, serif';c.fillText('云',107,181);
  }));
  const plaque=m.keep(new THREE.MeshStandardMaterial({map:title,roughness:.81,emissiveMap:title,emissive:0xead1a1,emissiveIntensity:.29}));
  joinery(room).put(plaque,new THREE.PlaneGeometry(2.069,.505),X,y,boardZ+.076);
  underside(X,boardZ,1.09,.087,y-.316);
  const trim=joinery(details);
  for(const k of sides){
    for(const dz of [3.53,-3.53]){
      // A short pierced transom above the folding shutters.
      const z=Z+dz;
      for(const h of [.347,.673])block(m.wood,X+3.835*k,height-h,z,3.45,.068,.071,.008);
      for(let i=0;i<10;i++){
        const xx=X+k*(2.27+.313*i);
        trim.block(m.red,xx,height-.51,z,.031,.319,.038);
        for(const side of sides){
          trim.beam(m.red,new V(xx,height-.51+side*.152,z),new V(xx+.313*k,height-.51-side*.152,z),.024);
        }
      }
      underside(X+3.835*k,z,1.73,.058,height-.72);
    }
  }
}

/** Two slatted wings leave a deep opening along the south axis. A low panel
 * protects each of the picture cabinet and the piano from the outer gallery. */
function screenJoinery(room:THREE.Group,details:THREE.Group,m:Finishes,solid:Solid) {
  const {block}=joinery(room), trim=joinery(details);
  for(const k of sides) {
    const x=X+k*5.56;
    const z=Z+3.531;
    for(const side of sides) {
      const dz=Z+side*2.46;
      // Outside rails stand beyond the posts. Close the last half bay with a
      // low sill, keeping the northern corners open to the air.
      block(m.red,x,floor+.758,dz,.186,.13,2.07,.01);
      block(m.wood,x,floor+.361,dz,.113,.722,2.052,.012);
      for(const sign of sides)trim.block(m.red,x,floor+.414,dz+sign*.564,.136,.447,.806,.024);
      solid(x,dz,.094,1.043);
    }
    block(m.wood,x,floor+1.512,Z,.113,3.024,2.794);
    solid(x,Z,.088,1.428);
    for(const sign of sides)block(m.red,x,floor+1.372,Z+sign*1.239,.163,2.739,.102,.009);
    for(let i=0;i<8;i++)trim.block(m.ebony,x,floor+2.545,Z+(i-3.5)*.319,.137,.704,.037);
    for(const h of [1.924,2.18,2.79])block(m.red,x,floor+h,Z,.159,.067,2.782,.008);
    // Translucent central mulberry paper, divided by narrow timber muntins.
    for(const [px,panelZ,panels] of [[3.84,z,2],[3.84,Z-3.54,1]]){
      for(const edge of sides)for(let n=0;n<panels;n++){
        const cx=X+k*(px+edge*(1.285-.717*n));
        const width=.714;
        block(m.wood,cx,floor+1.254,panelZ,width,2.508,.063);
        block(m.silk,cx,floor+1.56,panelZ,.616,1.619,.071);
        block(m.red,cx,floor+.367,panelZ,.573,.506,.09,.015);
        for(const s of sides){
          block(m.red,cx+s*.326,floor+1.244,panelZ,.061,2.488,.115,.006);
          trim.block(m.wood,cx+s*.103,floor+1.56,panelZ,.021,1.619,.092);
        }
        for(let row=0;row<9;row++)trim.block(m.wood,cx,floor+.777+row*.196,panelZ,width-.051,.023,.095);
        for(const h of [.087,.694,2.424])block(m.red,cx,floor+h,panelZ,width-.015,.104,.111,.007);
        solid(cx,panelZ,width*.5,.073);
      }
      if(panelZ<Z) {
        block(m.wood,X+k*px,floor+.408,panelZ,1.89,.82,.101);
        block(m.red,X+k*px,floor+.833,panelZ,2.091,.108,.183,.009);
        solid(X+k*px,panelZ,1.04,.094);
      }
    }
    // Bypass the 80 cm maintenance gaps outside the screens.
    solid(X+k*5.844,Z,.316,depth);
    solid(X+k*3.943,Z+3.88,1.907,.356);
  }
  solid(X,Z-3.927,width,.418);
}

export function buildLanternHouse(options:LanternOptions) {
  const {environment,coarse,base,surfaces}=options;
  const root=new THREE.Group(),span=new THREE.Group(),room=new THREE.Group(),details=new THREE.Group();
  root.name='照影轩 · East cliff';span.name='照影轩 · twelve treads';room.name='照影轩 · rafters and screens';
  details.name='照影轩 · tracery';
  root.add(span,room,details);
  environment.root.add(root);
  const m=lanternFinishes(surfaces,base);
  const solid:Solid=(x,z,halfX,halfZ)=>environment.colliders.push({x,z,halfX,halfZ});
  environment.walkAreas.push({x:X,z:Z,halfX:width,halfZ:depth},
    {x:X,z:(south+plan.landing)/2,halfX:w,halfZ:(plan.landing-south)/2});
  stair(span,m,solid);
  deck(room,m);
  eaves(room,details,m,solid,environment);
  screenJoinery(room,details,m,solid);
  for(const g of [span,room,details])batch(g);
  const cliff=growCliff(root,surfaces,base,coarse,X+w,'east');
  const piano=buildPiano(root,m,options,options.open);
  const album=buildPrintCabinet(root,m,options,options.prints,options.open);
  const projector=buildLantern(root,m,options,options.prints,options.open);
  const light=new THREE.PointLight(0xffbf78,1.5,8.6,1.67);
  light.position.set(X-.39,floor+2.73,Z+1.84);
  light.name='照影轩 · lamp bounce';
  options.scene.add(light);
  return {
    frame:projector.frame,project:projector.project,projection:projector.projection,stool:piano.stool,
    mount:album.mount,
    projectFilm:projector.projectFilm,screenReady:projector.screenReady,
    endFilm:projector.endFilm,onRollUp:projector.onRollUp,
    update(time:number,eye:THREE.Vector3,night:number,reduced:boolean){
      const near=(eye.x-X)**2+(eye.z-Z)**2<(coarse?17:24)**2;
      details.visible=near;
      piano.update(near,eye,night,reduced);album.update(near);projector.update(time,near,night,reduced);
      light.intensity=1.91+night*4.34;
      m.update(night,reduced?0:.027*Math.sin(time*4.2)*Math.sin(time*6.7));
      cliff.update(time,reduced);
    },
    dispose(){
      cliff.dispose();
      light.removeFromParent();light.dispose();
      root.removeFromParent();
      root.traverse(o=>{
        if(o instanceof THREE.InstancedMesh)o.dispose();
        if(o instanceof THREE.Mesh)o.geometry.dispose();
      });
      m.dispose();
    }
  };
}
