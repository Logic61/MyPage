import * as THREE from 'three';
import { NORTH_HALL_RISE, NORTH_HALL_SETBACK } from './hall-terrace';
import { joinery, batch, panelTexture } from './joinery';

// The baked and procedural halls use the same 660 × 1960 mm bench pad.
// Its top is 55 mm above the 725 mm cap. The raised return is at -Z.
// No new collision rectangles. Walking and vaulting use the original seat.
export const westWindow={
  x:-5.43, y:.78+NORTH_HALL_RISE+.0006, z:-8.02-NORTH_HALL_SETBACK,
  seat:-.073, back:-.851, spine:-.152, cards:.157, desk:-.532,
  approach:{x:-4.13,z:-10.65},
} as const;
const site=westWindow;
const V=THREE.Vector3;
const paperWidth=.284,paperHeight=paperWidth*2/3;
const width=.139, height=.213;

function print(x:number,y:number,w:number,h:number,u:number,v:number){
  return [(x+u*w)/1024,1-(y+v*h)/1024];
}
/** Eight faces, a turned-out foot, neck and lip. Dip the top along the head
 * axis and lift the far edge. Each strip shares normals along the fall of
 * the curve but meets its neighbours at a glazed corner. */
export function ceramicHeadrest(){
  const verts:number[]=[],uvs:number[]=[],indices:number[]=[];
  const point=(x:number,y:number,z:number,uv:number[])=>{
    verts.push(.1415*x,y,.099*z);
    uvs.push(...uv);
    return verts.length/3-1;
  };
  const curve=(x:number,z:number)=>.018*x*x-.003*z;
  const height=(x:number,z:number)=>.085+curve(x,z);
  const perimeter=[[-1,-.565],[-.56,-1],[.56,-1],[1,-.565],[1,.565],[.56,1],[-.56,1],[-1,.565]];
  const steps=20;
  const layers=[
    [0,.95,0],[.003,.965,0],[.009,.96,0],[.011,.924,0],
    [.066,.931,.89],[.070,.93,1],[.072,.982,1],[.075,1,1],
    [.082,1,1],[.085,.986,1]
  ];
  for(const [side,[x0,z0]] of perimeter.entries()){
    const [x1,z1]=perimeter[(side+1)%8];
    for(let j=0;j<layers.length;j++){
      const [h,r,amount]=layers[j];
      for(let i=0;i<=steps;i++){
        const t=i/steps,a=(x0+(x1-x0)*t)*r,b=(z0+(z1-z0)*t)*r;
        const surface=(j===3||j===4)?print(588,7,422,151,1-t,j===3?1:0)
          :print(576,329,32,16,t,j/layers.length);
        const k=point(a,h+curve(a,b)*amount,b,surface);
        if(i&&j)indices.push(k-steps-2,k-1,k,k-steps-2,k,k-steps-1);
      }
    }
  }
  // Connect the matching front and back lip. Split at the exact facet
  // corners so there are no pinholes in grazing light.
  const nx=3*steps;
  for(let j=0;j<=steps;j++){
    for(let i=0;i<=nx;i++){
      const x=i<steps?-1+.44*i/steps:i<2*steps?-.56+1.12*(i-steps)/steps:.56+.44*(i-2*steps)/steps;
      const z=(2*j/steps-1)*(1-Math.max(0,Math.abs(x)-.56)*(.435/.44));
      const k=point(x*.986,height(x*.986,z*.986),z*.986,print(0,0,566,396,(x+1)/2,(z+1)/2));
      if(i&&j)indices.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function passage(x:number,y:number,w:number,h:number,side:0|1|2) {
  const facing=side===2;
  const g=new THREE.PlaneGeometry(width-.0004,height-.001,36,2);
  const {uv,position}=g.attributes;
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i);
    const [s,t]=print(x,y,w,h,facing?1-u:u,v);
    uv.setXY(i,s,t);
    const rise=side===0?0:.006*Math.sin(u*Math.PI)*(.65+.7*u);
    position.setZ(i,facing?-rise:rise);
  }
  g.rotateX(-Math.PI/2);
  if(facing){
    const index=g.index!;
    for(let i=0;i<index.count;i+=3){
      const k=index.getX(i+1);
      index.setX(i+1,index.getX(i+2));index.setX(i+2,k);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Book and loose leaves are different volumes, with independent pivots.
 * The front half turns around the right-hand sewing. */
export function makeWindowBook(atlas:THREE.Texture,top:THREE.Texture,under:THREE.Texture){
  const body=new THREE.Group(),table=new THREE.Group(),binding=new THREE.Group(),cover=new THREE.Group();
  body.position.set(site.x,site.y,site.z);
  body.name='West window · a book beside the pillow';
  table.name='Seat and loose album leaves';
  binding.name='Book of Songs · left page';
  cover.name='Book of Songs · right page';
  binding.position.set(site.spine,.003,site.desk);
  cover.position.set(0,.015,0);
  body.add(table,binding);
  const solid=(color:number)=>new THREE.MeshStandardMaterial({color,roughness:.8});
  const ink=(map:THREE.Texture,glow=.21,roughness=.79)=>new THREE.MeshStandardMaterial({
    map,emissiveMap:map,emissiveIntensity:glow,emissive:0xffedd3,roughness,
  });
  const paper=solid(0xe3c693),linen=solid(0x1c4051),thread=solid(0xf2d99b),silk=solid(0xa03420);
  const text=ink(atlas),pottery=ink(atlas,.1,.33);
  const pages=[ink(top,.35),ink(under,.35)];
  const a=joinery(table);
  // A narrow woven border sits directly on the blue cushion.
  const mat=panelTexture(256,768,c=>{
    c.fillStyle='#26454a';c.fillRect(0,0,256,768);
    for(let i=0;i<768;i+=2){
      c.fillStyle=i%6?'#234449':'#2c4c4e';c.fillRect(0,i,256,1);
    }
    c.strokeStyle='#987345';c.lineWidth=1;
    c.strokeRect(3,3,250,762);c.strokeRect(9,9,238,750);
    c.fillStyle='#a18656';
    for(let n=0;n<2;n++)for(let i=0;i<191;i++)c.fillRect(6+n*243,i*4+4,1.4,2);
    for(let n=0;n<2;n++)for(let i=0;i<61;i++)c.fillRect(i*4+8,6+n*756,2,1.4);
  });
  const textile=ink(mat,.036);
  a.put(textile,new THREE.PlaneGeometry(.608,1.903).rotateX(-Math.PI/2),0,0,0);
  const pillow=a.put(pottery,ceramicHeadrest(),.001,.00045,site.back);
  pillow.rotation.y=-.04;
  // Lapped edges underneath. At the foot a narrow red ribbon is folded
  // back, so the hand can draw an individual leaf out of the stack.
  const below=.011;
  a.block(linen,site.cards,.0025,site.desk,paperWidth+.011,.004,paperHeight+.014,.0014);
  for(let j=0;j<3;j++){
    const b=a.block(paper,site.cards+.0008*j,.0059+j*.002,site.desk-.001*j,
      paperWidth,.0019,paperHeight);
    b.rotation.y=-.024+j*.021;
  }
  a.block(silk,site.cards+.062,.0029,site.desk+.116,.018,.001,.051);
  a.block(silk,site.cards+.056,.0018,site.desk+.146,.018,.001,.031).rotation.y=-.46;
  batch(table);
  const lower=joinery(binding),upper=joinery(cover);
  for(const [part,dy] of [[lower,0],[upper,.001]] as const){
    part.block(paper,-width/2,.007+dy,0,width-.001,.013,height-.001,.0008);
    for(let j=0;j<3;j++){
      part.block(thread,-width/2,.0027+.0037*j+dy,height/2-.00044,width-.002,.00045,.00024);
    }
  }
  lower.block(linen,-width/2,.0007,0,width,.0014,height);
  lower.put(text,passage(17,491,342,504,1),-width/2,.01365,0);
  upper.put(text,passage(359,491,342,504,2),-width/2,.0014,0);
  upper.block(linen,-width/2,.01515,0,width,.0014,height);
  upper.put(text,passage(765,193,216,342,0),-width/2,.016,0);
  // Four pale silk loops with a head and tail return.
  for(const z of [-.086,-.029,.029,.086]){
    upper.dowel(thread,new V(-.014,.0164,z),new V(0,.0164,z),.00072);
    upper.dowel(thread,new V(0,.0164,z),new V(0,0,z),.00072);
    lower.dowel(thread,new V(0,.0143,z),new V(0,.0006,z),.00072);
  }
  upper.dowel(thread,new V(-.014,.0163,-.106),new V(-.014,.0163,.106),.00064);
  for(const z of [-.106,.106])upper.dowel(thread,new V(-.014,.0163,z),new V(-.014,.001,z),.00064);
  batch(binding);batch(cover);binding.add(cover);

  const shadow=panelTexture(192,192,c=>{
    for(let i=0;i<12;i++){
      c.fillStyle='rgba(9,12,9,.091)';c.fillRect(i,i,192-i*2,192-i*2);
    }
  });
  const dim=new THREE.MeshBasicMaterial({transparent:true,map:shadow,depthWrite:false});
  function shade(x:number,z:number,w:number,h:number){
    const sh=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2),dim);
    sh.position.set(x,.00027,z);sh.userData.ignoreInteractionRay=true;body.add(sh);
    return sh;
  }
  shade(site.spine-width/2,site.desk,.162,.242);
  const end=shade(site.spine+width/2,site.desk,.16,.238);
  shade(site.cards,site.desk,.318,.222);
  shade(.002,site.back,.283,.203);
  const down=new THREE.Mesh(new THREE.PlaneGeometry(paperWidth,paperHeight).rotateX(-Math.PI/2),pages[1]);
  down.position.set(site.cards,below+.0003,site.desk);
  down.receiveShadow=true;
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(paperWidth,paperHeight,32,2).rotateX(-Math.PI/2),pages[0]);
  sheet.position.set(site.cards,below+.0013,site.desk);
  sheet.receiveShadow=true;
  body.add(down,sheet);
  const {position,uv}=sheet.geometry.attributes;
  function lift(t:number,dir:number){
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i),toward=dir>0?1-u:u;
      const r=toward*paperWidth;
      const angle=t*(.35+1.26*toward+v*.12);
      position.setX(i,dir*(paperWidth*.5-r*Math.cos(angle)-.088*t));
      position.setY(i,r*Math.sin(angle)+.0016*(u-.5)**2);
      position.setZ(i,(.5-v)*paperHeight+t*.016*toward);
    }
    position.needsUpdate=true;
    sheet.geometry.computeVertexNormals();
    sheet.geometry.computeBoundingSphere();
  }
  lift(0,1);
  return {
    body,binding,sheet,down,lift,
    turn(t:number){
      cover.rotation.z=-t*Math.PI;
      end.scale.x=Math.max(.001,t);
      end.visible=t>.1;
    },
    dispose(){
      body.removeFromParent();
      body.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()});
      for(const m of [paper,linen,thread,silk,text,pottery,...pages,textile,dim])m.dispose();
      mat.dispose();shadow.dispose();
    }
  };
}
