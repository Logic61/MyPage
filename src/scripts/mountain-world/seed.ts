import * as THREE from 'three';

const store='cloud-court:seeds';
/** Use calendar boundaries: a short midnight visit can still be followed by a fresh leaf. */
export function localDay(date:Date){
  return Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
}
export function stageFor(day:number,first:number|null) {
  if(!first || first>day)return 0;
  const age=day-first;
  return age===0?1:age<3?2:age<7?3:4;
}

/** The second line of Seeds takes a few actual mornings to reach the desk. */
export function growSeed(parent:THREE.Group,left:THREE.Box3,right:THREE.Box3){
  const p=left.getCenter(new THREE.Vector3());
  p.z=Math.min(left.min.z,right.min.z)-.169;
  const ray=new THREE.Raycaster(p.clone().add(new THREE.Vector3(0,.068,0)),new THREE.Vector3(0,-1,0),0,.24);
  const top=ray.intersectObject(parent,true).find(hit=>hit.object instanceof THREE.Mesh);
  if(!top)return;
  const root=new THREE.Group();root.name='From the poem Seeds';
  root.position.copy(parent.worldToLocal(top.point));parent.add(root);
  const material=(color:string,roughness:number,side:THREE.Side=THREE.FrontSide)=>new THREE.MeshStandardMaterial({color,roughness,side});
  const enamel=material('#627f79',.23,THREE.DoubleSide),foot=material('#443027',.69),soil=material('#463424',1);
  const hull=material('#bd7a39',.7),stem=material('#899d49',.75);
  const shade=material('#466442',.84,THREE.DoubleSide),sun=material('#91a648',.8,THREE.DoubleSide);
  const materials=[enamel,foot,soil,hull,stem,shade,sun];
  const vector=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const pieces:{age:number;mesh:THREE.Mesh}[]=[];
  function piece(geometry:THREE.BufferGeometry,mat:THREE.Material,age=0) {
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.receiveShadow=true;mesh.castShadow=true;root.add(mesh);pieces.push({age,mesh});return mesh;
  }
  const profile=[[.042,0],[.043,.005],[.044,.008],[.061,.017],[.072,.035],[.075,.058],
    [.078,.063],[.078,.066],[.076,.068],[.072,.068],[.070,.065],[.070,.056],[.066,.039],[0,.04]];
  piece(new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),40),enamel);
  piece(new THREE.TorusGeometry(.075,.0012,6,40),foot).rotateX(Math.PI/2).position.y=.059;
  piece(new THREE.CylinderGeometry(.069,.065,.016,40),soil).position.y=.048;
  const clod=new THREE.DodecahedronGeometry(.004,0);
  const bed=new THREE.InstancedMesh(clod,foot,13),stone=new THREE.Object3D();
  root.add(bed);bed.receiveShadow=true;
  for(let i=0;i<bed.count;i++){
    const a=i*2.39996,r=.019+.044*((i*.61)%1),f=.74+(i%5)*.091;
    stone.position.set(r*Math.sin(a),.056,r*Math.cos(a));
    stone.scale.set(f*1.44,f*.68,f);stone.rotation.y=a;
    stone.updateMatrix();bed.setMatrixAt(i,stone.matrix);
  }
  const shell=piece(new THREE.SphereGeometry(.009,14,10),hull);
  shell.position.set(.009,.058,-.004);shell.scale.set(1.8,.87,.91);shell.rotation.z=.22;
  const anchors=[vector(0,.056,0),vector(-.009,.083,-.007),vector(.012,.149,.006),vector(.021,.21,.015),vector(0,.255,.02)];
  for(let i=1;i<anchors.length;i++){
    const from=anchors[i-1],tip=anchors[i];
    const centre=from.clone().lerp(tip,.55);centre.x+=i%2?-.0045:.0045;
    piece(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from,centre,tip),8,.0037-.00047*i,7,false),stem,i);
  }
  function leaf(age:number,angle:number,length:number,ratio:number) {
    const p:number[]=[],indices:number[]=[],x=Math.cos(angle),z=Math.sin(angle);
    for(let i=0;i<=12;i++){
      const f=i/12, d=length*f, span=length*ratio*Math.sin(f*Math.PI)**.83;
      for(const j of [-1,0,1]){
        const h=length*(Math.sin(f*2.25)*.42+.17*f)-Math.abs(j)*span*.35;
        p.push(x*d+j*z*span,h,-x*j*span+z*d);
      }
      if(i>0)for(let j=0;j<2;j++){
        const a=(i-1)*3+j;indices.push(a,a+3,a+4,a,a+4,a+1);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(indices);geo.computeVertexNormals();
    piece(geo,age%2?shade:sun,age).position.copy(anchors[age]);
  }
  leaf(1,2.83,.028,.21);leaf(1,-.45,.032,.27);
  leaf(2,.47,.074,.28);leaf(2,-2.6,.078,.26);
  leaf(3,-.98,.092,.24);leaf(3,2.05,.082,.26);
  leaf(4,3.28,.074,.26);leaf(4,.36,.067,.22);
  let first:number|null=null,shown=-1;
  try {
    const day=Number(localStorage.getItem(store));
    if(Number.isInteger(day)&&day>0&&day<=localDay(new Date()))first=day;
  }catch{}
  function update(opened:boolean){
    const day=localDay(new Date());
    if(opened&&!first){
      first=day;
      try{localStorage.setItem(store,String(day));}catch{}
    }
    const stage=stageFor(day,first);
    if(stage===shown)return;
    for(const part of pieces)part.mesh.visible=stage>=part.age;
    shown=stage;
  }
  update(false);
  return {
    root,update,dispose(){
      root.removeFromParent();
      clod.dispose();bed.dispose();
      new Set(pieces.map(p=>p.mesh.geometry)).forEach(g=>g.dispose());
      materials.forEach(m=>m.dispose());
    },
  };
}
