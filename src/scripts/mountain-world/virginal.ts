import * as THREE from 'three';
import { batch, joinery, panelTexture } from './joinery';
import { manual } from './manual';
import type { Finishes } from './lantern-finishes';

const V=THREE.Vector3;
const signs=[-1,1];

/** A thread-bound copy on one end of the bench. The title strip is set
 * upright when seen from behind the stool. Keep the centre clear. */
export function bindDream(m:Finishes) {
  const book=new THREE.Group();
  book.name='幻梦 · the book on the stool';
  book.position.set(.225,.516,.993);book.rotation.y=.13;
  const {put,block,cylinder,dowel}=joinery(book);
  const cloth=m.keep(new THREE.MeshStandardMaterial({color:0x31545d,roughness:.82,emissive:0x173838,emissiveIntensity:.37}));
  const w=.184,h=.257;
  block(cloth,0,.001,0,w,.002,h,.0006);
  block(m.silk,.0004,.011,0,w-.004,.018,h-.008,.002);
  block(cloth,0,.021,0,w,.0025,h,.0006);
  for(let i=0;i<7;i++)block(m.wood,-.089,.004+.002*i,0,.0007,.0004,h-.01);
  const title=m.image(panelTexture(156,484,c=>{
    c.fillStyle='#f1dfb7';c.fillRect(0,0,156,484);
    c.strokeStyle='#845739';c.lineWidth=3;
    c.strokeRect(9,9,138,466);c.lineWidth=1.4;c.strokeRect(15,15,126,454);
    c.fillStyle='#26363a';c.font='94px "Cloudrest Inscription",KaiTi,STKaiti,"Noto Serif SC",serif';c.textAlign='center';
    c.fillText('幻',78,153);c.fillText('梦',78,277);
    c.strokeStyle='#b0422d';c.lineWidth=5;c.strokeRect(53,366,50,50);c.strokeRect(64,377,25,25);
    c.beginPath();c.moveTo(78,364);c.lineTo(78,391);c.stroke();
  }));
  const label=m.keep(new THREE.MeshStandardMaterial({map:title,emissiveMap:title,emissive:0xffdbad,emissiveIntensity:.49,roughness:.81}));
  put(label,new THREE.PlaneGeometry(.045,.14),-.051,.0226,-.039).rotation.x=-Math.PI/2;
  // Four-hole stab binding on the right edge, and an uncut silk bookmark.
  for(const z of [-.094,-.034,.035,.095]){
    dowel(m.silk,new V(.076,.0231,z),new V(.093,.0231,z),.0012,6);
    cylinder(m.silk,.0926,.0116,z,.0011,.023,6);
  }
  dowel(m.silk,new V(.076,.0231,-.128),new V(.076,.0231,.128),.0011,6);
  const ribbon=m.keep(new THREE.MeshStandardMaterial({color:0xbc3821,emissive:0xb4401d,emissiveIntensity:.24}));
  block(ribbon,-.029,.008,.145,.013,.001,.045);
  block(ribbon,-.029,-.021,.17,.013,.059,.001).rotation.x=-.095;
  block(m.gold,-.029,-.052,.173,.016,.005,.004);
  batch(book);
  return book;
}

// A curving stalk, pairs of split leaves and a single red flower. Smaller
// than a soundboard rose, the repeat is printed only on the keywell.
function border(c:CanvasRenderingContext2D){
  c.fillStyle='#deb46a';c.fillRect(0,0,1280,204);
  const ink='#382b20';
  for(const y of [6,16,185,194]){
    c.fillStyle=ink;c.fillRect(0,y,1280,4);
  }
  for(let i=0;i<10;i++){
    c.save();c.translate(i*128+64,102);
    if(i%2)c.scale(1,-1);
    c.strokeStyle=ink;c.lineWidth=5;
    c.beginPath();c.moveTo(-65,0);c.bezierCurveTo(-19,-102,19,-102,65,0);c.stroke();
    c.fillStyle=ink;
    for(const k of signs){
      c.save();c.scale(k,1);
      c.beginPath();c.moveTo(0,-73);c.quadraticCurveTo(49,-42,36,-12);
      c.quadraticCurveTo(12,-27,0,-73);c.fill();
      c.beginPath();c.moveTo(0,69);c.quadraticCurveTo(8,26,43,22);
      c.quadraticCurveTo(40,52,0,69);c.fill();
      c.restore();
    }
    c.beginPath();c.moveTo(0,3);c.lineTo(0,85);c.stroke();
    for(let j=0;j<6;j++){
      c.rotate(Math.PI/3);c.fillStyle=j%2?'#a9361e':'#913421';
      c.beginPath();c.ellipse(0,-13,9,17,0,0,Math.PI*2);c.fill();
    }
    c.fillStyle='#f5d690';c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fill();
    c.restore();
  }
}

/** The case borrows the eccentric keyboard and horizontal stringing of
 * the Flemish muselar. It is a fictional instrument for this room, not a
 * reconstruction of a particular specimen. Lid, case and keys are picked
 * separately. Print and sound are loaded only after opening the book. */
export function buildVirginal(piano:THREE.Group,m:Finishes,base:string,ivory:THREE.Material){
  const body=new THREE.Group(),lid=new THREE.Group(),keys=new THREE.Group(),assembly=new THREE.Group();
  body.name='华胥 · soundboard and bridge';lid.name='华胥 · the painted lid';keys.name='Virginal · C2 to C6';
  assembly.add(body,lid,keys);assembly.visible=false;piano.add(assembly);
  const {ebony,wood,red,gold}=m;
  const {put,block,turned,cylinder,beam,dowel}=joinery(body);
  const paint=m.keep(new THREE.MeshStandardMaterial({color:0x214640,roughness:.47,metalness:.106}));
  const wire=m.keep(new THREE.MeshStandardMaterial({color:0xd6ae5d,roughness:.37,metalness:.58,emissive:0xb68b46,emissiveIntensity:.132}));
  const leaves=m.keep(new THREE.MeshStandardMaterial({color:0xddae6b,roughness:.74,emissive:0xffd0a4,emissiveIntensity:.235}));
  const pass=m.keep(new THREE.MeshStandardMaterial({color:0x334e44,roughness:.65,emissive:0xffeacb,emissiveIntensity:.21}));
  const board=m.keep(new THREE.MeshStandardMaterial({color:0xdfab69,roughness:.78,emissive:0xc78a46,emissiveIntensity:.13}));
  const front=joinery(lid);
  const keytops=m.keep(new THREE.MeshStandardMaterial({color:0x424c4d,roughness:.29,emissive:0x273538,emissiveIntensity:.68}));
  const ply=manual(keys,keytops,ivory,'virginal');
  for(const k of signs){
    const x=k*.68;
    for(const z of [-.246,.248]){
      turned(ebony,x,0,z,[[.032,0],[.042,.019],[.041,.037],[.027,.048],[.027,.128],
        [.041,.149],[.033,.162],[.021,.216],[.026,.402],[.046,.448],[.031,.483],
        [.043,.508],[.044,.535],[.039,.547],[.039,.616]],12);
      for(const y of [.025,.149,.452,.531])cylinder(gold,x,y,z,.044,.0065,12);
      block(wood,x,.596,z,.09,.106,.089,.008);
    }
    block(ebony,x,.12,0,.036,.046,.48,.004);
    block(ebony,x,.575,0,.052,.083,.48,.004);
    block(ebony,0,.579,k*.245,1.36,.074,.042,.004);
    block(gold,0,.583,k*.268,1.36,.003,.003);
  }
  block(wood,0,.121,0,1.369,.044,.035,.005);
  block(ebony,0,.645,.002,1.541,.068,.644,.009);
  block(paint,0,.682,.002,1.522,.023,.622);
  block(gold,0,.696,.009,1.54,.006,.624,.001);
  block(ebony,0,.709,.002,1.534,.019,.63,.0025);
  block(wood,0,.768,-.067,1.493,.108,.46);
  block(board,0,.834,-.063,1.482,.032,.44,.004);
  block(paint,0,.808,-.293,1.516,.218,.036,.003);
  for(const side of signs){
    block(paint,side*.744,.808,.008,.03,.218,.607,.003);
    block(gold,side*.749,.922,.008,.017,.006,.614,.002);
  }
  for(const [x,w] of [[-.471,.552],[.622,.247]]){
    block(ebony,x,.813,.245,w,.198,.141,.007);
    block(paint,x,.81,.31,w,.184,.018,.004);
    const strip=new THREE.PlaneGeometry(w-.027,.136);
    const uv=strip.getAttribute('uv');
    const motifs=x<0?6:3;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*motifs/10);
    put(leaves,strip,x,.812,.32);
    block(wood,x,.914,.24,w,.021,.164,.006);
    for(const y of [.735,.889,.92])block(gold,x,y,.323,w,.005,.004);
  }
  block(paint,.147,.846,.164,.696,.133,.019,.005);
  block(ebony,.147,.786,.174,.692,.009,.019,.001);
  put(leaves,new THREE.PlaneGeometry(.683,.102),.147,.848,.1748);
  block(ebony,.147,.91,.165,.692,.023,.026,.003);
  block(gold,.147,.92,.181,.692,.004,.005);
  // Rosette cut through the soundboard, clear of the short treble wires.
  const cx=-.437,cz=-.105;
  cylinder(ebony,cx,.85,cz,.081,.004,32);
  for(const radius of [.027,.068,.079]){
    put(gold,new THREE.TorusGeometry(radius,.0029,5,32),cx,.855,cz).rotation.x=Math.PI/2;
  }
  for(let j=0;j<9;j++){
    const angle=j*Math.PI/9;
    const a=Math.sin(angle)*.067,b=Math.cos(angle)*.067;
    dowel(wire,new V(cx-a,.854,cz-b),new V(cx+a,.854,cz+b),.0023,6);
  }

let left:THREE.Vector3|undefined,right:THREE.Vector3|undefined;
  for(let j=0;j<49;j++){
    const t=j/48,z=.139-t*.384;
    const a=-.68+1.063*t**.81,b=.622+.041*Math.sin(Math.PI*t);
    const l=new V(a,.859,z),r=new V(b,.859,z);
    if(left&&right){
      beam(red,left,l,.017,.015);beam(red,right,r,.017,.015);
    }
    left=l;right=r;
    block(wire,(a+b)/2,.867,z,b-a,.0012,.00122);
    for(const x of [a-.027,b+.038])cylinder(gold,x,.862,z,.0025,.021,6);
    const jackX=-.168+.632*t;
    block(ebony,jackX,.864,z-.003,.008,.031,.004);
    block(ivory,jackX,.878,z-.002,.008,.004,.006);
  }
  // A separate damper rail is carried clear of the strings.
  beam(ebony,new V(-.192,.899,.152),new V(.474,.899,-.254),.021,.025,.002);
  for(const [x,z] of [[-.192,.152],[.474,-.254]])block(ebony,x,.874,z,.023,.052,.026);
  const cardWidth=1.467,cardHeight=cardWidth*562/1800;
  lid.position.set(0,.93,-.287);lid.rotation.x=-.121;
  front.block(paint,0,.254,0,1.525,.51,.034,.007);
  front.put(pass,new THREE.PlaneGeometry(cardWidth,cardHeight),0,.254,.0179);
  for(const k of signs){
    front.block(ebony,k*.749,.254,.002,.029,.503,.041,.004);
    front.block(gold,k*.734,.254,.023,.005,.49,.005,.001);
    front.block(ebony,0,.254+k*.244,.002,1.508,.021,.041,.004);
    front.block(gold,0,.254+k*.235,.022,1.47,.005,.006,.001);
    cylinder(gold,k*.505,.925,-.281,.008,.142,10).rotation.z=Math.PI/2;
    for(let j=0;j<3;j++)front.block(gold,k*(.45+j*.051),.013,.023,.018,.026,.004);
  }
  const a=new V(-.733,.915,.217),b=new V(-.731,1.287,-.312);
  dowel(gold,a,b,.0045,8);
  for(const v of [a,b])put(gold,new THREE.SphereGeometry(.01,8,6),v.x,v.y,v.z);
  batch(body);batch(lid);
  let primed=false;
  function print(){
    primed=true;
    leaves.color.setHex(0xffffff);
    leaves.map=leaves.emissiveMap=m.image(panelTexture(1280,204,border));
    leaves.needsUpdate=true;
    m.load(base+'/world/music/huaxu.webp',art=>{
      pass.color.setHex(0xffffff);pass.map=pass.emissiveMap=art;pass.needsUpdate=true;
    });
  }
  return {
    body,lid,keys,
    update(visible:boolean,night:number,pressed?:Float32Array,hand?:Float32Array) {
      assembly.visible=visible;
      if(!visible)return;
      if(!primed)print();
      pass.emissiveIntensity=.41+night*.23;
      leaves.emissiveIntensity=.19+night*.16;
      ply(pressed,hand);
    }
  };
}
