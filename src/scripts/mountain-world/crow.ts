import * as THREE from 'three';

const V=THREE.Vector3;
const lerp=THREE.MathUtils.lerp;
const tau=Math.PI*2;
type Oval=[number,number,number,number]; // along bill-to-tail axis, height, half width, half depth
type Triple=[number,number,number];

/** All dimensions in metres. -Z is the nose. The legs hang from the
 * horizontal frame, so pitching up to brake does not swing the toes
 * through the branch. Body, throat, cap and beak have separate profiles. */
function carving() {
  const xyz:number[]=[],rgb:number[]=[],tri:number[]=[];
  const point=(x:number,y:number,z:number,c:THREE.Color,v=1)=>{
    xyz.push(x,y,z);rgb.push(c.r*v,c.g*v,c.b*v);return xyz.length/3-1;
  };
  function section(count:number,start:number) {
    for(let j=0;j<count;j++){
      const a=start+j,b=start+(j+1)%count;
      tri.push(a-count,b-count,a,b-count,b,a);
    }
  }
  function oval(shape:Oval[],ink:number,n=16,x=0) {
    const col=new THREE.Color(ink);
    for(const [i,[z,y,rx,ry]] of shape.entries()){
      const start=xyz.length/3;
      for(let j=0;j<n;j++){
        const a=tau*j/n,h=Math.sin(a);
        point(x+Math.cos(a)*rx,y+h*ry,z,col,.76+.22*h+.14*Math.sin(a*7+i*.26));
      }
      if(i)section(n,start);
    }
  }
  function bead(x:number,y:number,z:number,r:number,colour:number,n=12) {
    const arc:Oval[]=[];
    for(let i=0;i<=n/2;i++){
      const a=i*tau/n,b=r*Math.sin(a);
      arc.push([z-Math.cos(a)*r,y,b,b]);
    }
    oval(arc,colour,n,x);
  }
  function quill(path:[number,number,number,number][],ink:number,sides=6){
    const shade=new THREE.Color(ink);
    const axis=new V(),w=new V(),up=new V();
    path.forEach(([x,y,z,r],i)=>{
      const a=path[Math.max(i-1,0)],b=path[Math.min(path.length-1,i+1)];
      axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
      w.set(1,0,0);w.addScaledVector(axis,-w.dot(axis)).normalize();
      up.crossVectors(axis,w);
      const start=xyz.length/3;
      for(let j=0;j<sides;j++){
        const q=tau*j/sides,u=Math.cos(q)*r,v=Math.sin(q)*r;
        point(x+w.x*u+up.x*v,y+w.y*u+up.y*v,z+w.z*u+up.z*v,shade,.84+.2*Math.sin(q));
      }
      if(i)section(sides,start);
    });
  }
  function build(parent:THREE.Group,material:THREE.Material,name:string) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(tri);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,material);mesh.name=name;parent.add(mesh);
    return mesh;
  }
  return {oval,bead,quill,build};
}

/** Feather barbs arch over the rachis. The bones carry the inner rows,
 * the wrist folds the long primaries back along the body. The flight
 * poses preserve feather length as each primary turns into the wind. */
function wing(parent:THREE.Group,side:number,material:THREE.Material) {
  const colour:number[]=[],faces:number[]=[];
  const ribs:{start:Triple;tip:Triple;rest:Triple;end:Triple;w:number;index:number;quill:boolean}[]=[];
  let cursor=0;
  const stations=[[0,.11],[.19,.81],[.53,1],[.75,.86],[.915,.55],[1,.016]];
  function vane(start:Triple,tip:Triple,rest:Triple,end:Triple,width:number,ink:number,quill=false) {
    const feather=new THREE.Color(ink);
    ribs.push({start,tip,rest,end,w:width,index:cursor,quill});
    for(let i=0;i<stations.length;i++)for(let j=0;j<3;j++){
      const k=cursor++,v=(j===0?.65:j===1?1.17:.86)*(.89+.18*Math.sin(i*.77));
      colour.push(feather.r*v,feather.g*v,feather.b*v);
      if(i>0&&j>0)faces.push(k-4,k-3,k,k-4,k,k-1);
    }
  }
  // From the separated fingers back to the trailing edge.
  const primaries=[[.437,-.123],[.498,-.082],[.518,-.04],[.513,.013],[.487,.066],
    [.451,.097],[.417,.115],[.383,.124],[.345,.127],[.314,.125]];
  primaries.forEach(([x,z],i)=>{
    const t=i/9;
    vane([.253-.048*t,.009-.004*t,-.086+.093*t],[x,.002+.014*(1-t),z],
      [.059,.025-.048*t,-.007+.042*t],[.026+.022*t,-.024-.02*t,.249-.058*t],
      i<2?.0175:.0225,[0x273348,0x242e3a,0x26334a][i%3],true);
  });
  for(let i=0;i<11;i++){
    const t=i/10;
    vane([.206-.163*t,.018,-.036+.012*t],[.282-.23*t,.006,.121+.021*Math.sin(t*3.3)],
      [.061-.013*t,.019+.023*t,-.014-.046*t],[.052-.013*t,-.04+.034*t,.187-.075*t],
      .022,[0x313e4a,0x273142,0x2d3542][i%3]);
  }
  for(let layer=0;layer<3;layer++)for(let i=0;i<15;i++){
    const t=i/14,a=.5-Math.abs(.5-t),y=.024+.006*layer;
    const x=.268-.24*t;
    const z=-.088+.1*a+.016*t;
    const f=.117-.033*layer;
    vane([x,y,z],[x+(.116-.026*layer)*(1-t),y-.012,z+f],
      [.064+.004*layer-.028*t,.016+.025*t,-.009-t*.051],[.058+.003*layer-.022*t,-.029+.06*t,.115-.032*layer-.076*t],
      .022,[0x2d3a49,0x334052,0x30384b,0x374758][(i+layer)%4]);
  }
  const geometry=new THREE.BufferGeometry(),positions=new THREE.BufferAttribute(new Float32Array(cursor*3),3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',positions);geometry.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
  geometry.setIndex(faces);geometry.boundingSphere=new THREE.Sphere(new V(),.6);
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=side>0?'Right primaries and coverts':'Left primaries and coverts';
  mesh.scale.x=side;
  parent.add(mesh);
  const root=new V(),span=new V(),width=new V(),up=new V();
  let previous=NaN,beat=NaN,twist=NaN;
  function set(open:number,flap:number,bend:number) {
    if(open===previous&&flap===beat&&bend===twist)return;
    previous=open;beat=flap;twist=bend;
    const arm=flap*open;
    const wrist=bend*open;
    const cs=Math.cos(arm),sn=Math.sin(arm),cw=Math.cos(wrist),sw=Math.sin(wrist);
    for(const {start,tip,rest,end,w,index,quill} of ribs){
      root.set(lerp(rest[0],start[0],open),lerp(rest[1],start[1],open),lerp(rest[2],start[2],open));
      span.set(lerp(end[0],tip[0],open)-root.x,lerp(end[1],tip[1],open)-root.y,lerp(end[2],tip[2],open)-root.z);
      // A closing wrist sweeps up before the primary feathers nest
      // along the flank. A straight tuck would cut through the perch.
      if(quill)span.y+=.086*Math.sin(open*Math.PI)**.8;
      const length=lerp(Math.hypot(rest[0]-end[0],rest[1]-end[1],rest[2]-end[2]),
        Math.hypot(start[0]-tip[0],start[1]-tip[1],start[2]-tip[2]),open);
      span.normalize().multiplyScalar(length);
      up.set(1-open,open,0);width.crossVectors(up,span).normalize();
      up.crossVectors(span,width).normalize();
      for(let i=0;i<stations.length;i++){
        const [u,f]=stations[i],convex=u*(1-u);
        const bow=convex*(quill?.04:.028);
        for(let j=0;j<3;j++){
          const offset=(j-1)*f*w;
          const ridge=bow+(j===1?.0032:-.0012)*f;
          let x=root.x+u*span.x+width.x*offset+up.x*ridge;
          let y=root.y+u*span.y+width.y*offset+up.y*ridge;
          const z=root.z+u*span.z+width.z*offset+up.z*ridge;
          if(x>.225){
            const hand=x-.225,dy=y-.027;
            x=.225+hand*cw-dy*sw;
            y=.027+hand*sw+dy*cw;
          }
          const dx=x-.04,dy=y-.02;
          positions.setXYZ(index+3*i+j,.04+cs*dx-sn*dy,.02+sn*dx+cs*dy,z);
        }
      }
    }
    positions.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  set(0,0,0);
  return set;
}

/** The tail spreads like a fan when airspeed drops. */
function tail(parent:THREE.Group,material:THREE.Material) {
  const geom=new THREE.BufferGeometry();
  const xyz=new THREE.BufferAttribute(new Float32Array(12*10*3),3).setUsage(THREE.DynamicDrawUsage);
  const rgb:number[]=[],faces:number[]=[];
  for(let i=0;i<12;i++){
    const col=new THREE.Color(i%2?0x273141:0x2e3948);
    for(let k=0;k<10;k++){
      const j=i*10+k,weight=(k%2?.7:1.13);
      rgb.push(col.r*weight,col.g*weight,col.b*weight);
      if(k>=3&&k%2)faces.push(j-3,j-2,j,j-3,j,j-1);
    }
  }
  geom.setIndex(faces);geom.setAttribute('position',xyz);geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geom.boundingSphere=new THREE.Sphere(new V(),.26);
  const fan=new THREE.Mesh(geom,material);fan.name='Rounded tail fan';fan.position.set(0,-.004,.089);parent.add(fan);
  let before=-1;
  return (brake:number)=>{
    if(Math.abs(before-brake)<.002)return;
    fan.rotation.x=-.22-.046*brake;
    before=brake;
    for(let i=0;i<12;i++){
      const n=(i-5.5)/5.5,angle=n*(.113+.578*brake);
      const len=.201+(.012-.022*brake)*(1-n*n);
      let j=i*10;
      for(const t of [0,.35,.76,.94,1])for(const side of [-1,1]){
        const w=(t===1?.003:t===0?.002:t>.9?.012:.015)*side;
        xyz.setXYZ(j++,n*.009+Math.sin(angle)*len*t+Math.cos(angle)*w,
          -.016*n*n+.011*t*(1-t)+.001*side+brake*.03*n*n,Math.cos(angle)*len*t-Math.sin(angle)*w);
      }
    }
    xyz.needsUpdate=true;geom.computeVertexNormals();
  };
}

export interface Plumage {
  open:number; flap:number; bend:number; brake:number; reach:number;
  pitch:number; roll:number; glance:number; nod:number; call:number;
}

export function carveCrow() {
  const root=new THREE.Group(),breast=new THREE.Group(),cap=new THREE.Group();
  const wingInk=new THREE.MeshStandardMaterial({roughness:.67,metalness:.12,vertexColors:true,side:THREE.DoubleSide});
  const ink=new THREE.MeshStandardMaterial({roughness:.72,vertexColors:true});
  const sheen=new THREE.MeshStandardMaterial({roughness:.28,vertexColors:true});
  ink.emissive.setHex(0x08090c);wingInk.emissive.setHex(0x0c1016);sheen.emissive.setHex(0x030406);
  root.add(breast);breast.add(cap);
  root.name='负雪堪栖否 · Winter crow';
  const body=carving();
  body.oval([[-.113,.015,.003,.002],[-.096,.008,.037,.044],[-.083,.001,.052,.061],
    [-.048,-.006,.062,.073],[-.006,-.006,.065,.068],[.039,-.005,.057,.057],
    [.077,-.003,.047,.042],[.122,0,.036,.023],[.146,-.006,.018,.012],[.166,-.009,0,0]],0x303849,22);
  body.oval([[-.133,.045,.007,.006],[-.114,.043,.038,.042],[-.08,.039,.047,.047],
    [-.043,.027,.05,.044],[.003,.018,.034,.024],[.051,0,0,0]],0x292f3d,19);
  body.build(breast,ink,'Breast and mantle');
  const head=carving();
  head.oval([[-.055,.002,0,0],[-.047,.006,.025,.023],[-.033,.012,.036,.032],
    [-.014,.011,.041,.043],[.007,.009,.044,.046],[.024,.006,.043,.041],[.041,.002,.035,.036],
    [.053,.003,.025,.025],[.062,.004,0,0]],0x222a37,20);
  head.build(cap,ink,'Cap and nape');
  const bill=carving();
  bill.oval([[-.106,-.012,0,0],[-.102,-.008,.002,.003],[-.088,-.002,.006,.0055],
    [-.065,.003,.011,.009],[-.046,.006,.018,.013],[-.022,.002,.024,.017]],0x252933,14);
  for(const side of [-1,1]){
    const dot=(x:number,y:number,z:number,size:number,colour:number)=>bill.bead(x*side,y,z,size,colour);
    dot(.0354,.014,-.021,.0093,0x867f6e);
    dot(.0368,.014,-.021,.0088,0x080907);
    dot(.0428,.0172,-.024,.0022,0xe9ead8);
    dot(.0128,.009,-.058,.0025,0x0c1017);
    for(let i=0;i<6;i++){
      const z=-.056-i*.0018,level=i*.002;
      bill.quill([[.024*side,.008+level,-.03,.0014],[.015*side,.003+level,z,.0001]],0x1d2631,4);
    }
  }
  bill.build(cap,sheen,'Beak and eye rings');
  const jaw=carving();
  jaw.oval([[-.101,-.01,.0005,.0003],[-.08,-.008,.006,.0052],[-.052,-.009,.014,.0073],[-.026,-.01,.021,.01]],0x282632,10);
  const mandible=jaw.build(cap,ink,'Moving bill');
  const wings=[wing(breast,-1,wingInk),wing(breast,1,wingInk)];
  const fan=tail(breast,wingInk);
  const legs=[-1,1].map(side=>{
    const limb=new THREE.Group(),feet=new THREE.Group();
    root.add(limb);limb.add(feet);
    const shank=carving();
    shank.oval([[-.027,-.061,.002,.003],[-.008,-.06,.021,.027],[.02,-.06,.019,.026],[.045,-.063,.008,.017],[.052,-.057,0,0]],0x292c34,12);
    shank.quill([[0,-.052,-.013,.008],[0,-.086,.031,.0065],[0,-.098,.037,.005],
      [0,-.108,.03,.0047],[0,-.14,.009,.004],[0,-.159,0,.0044]],0x393432,8);
    for(let i=0;i<5;i++){
      const t=.12*i;
      shank.bead(0,-.119-.035*t,.023-.021*t,.0047,0x554944,8);
    }
    shank.build(limb,ink,'Hock and tarsus');
    const claws=carving();
    for(const i of [-1,0,1,2]) {
      const t=i===2?-1:1;
      const x=(i===2?.002:i*.013)*side;
      claws.quill([[0,.002,0,.004],[x*.61,.001,-.014*t,.0029],[x,-.007,-.023*t,.0024],
        [x*1.1,-.018,-.026*t,.0019],[x*1.1,-.026,-.022*t,.00015]],0x3c3534,6);
    }
    claws.build(feet,sheen,'Hind claw and three forward toes');
    feet.position.y=-.16;
    limb.position.set(side*.026,-.004,side*.009);
    return {limb,feet,side};
  });
  root.traverse(p=>{p.userData.ignoreAmbientOcclusion=p.userData.ignoreInteractionRay=true;});
  function pose(s:Plumage) {
    breast.rotation.set(s.pitch,0,s.roll,'ZXY');
    // Extend the neck into the relative wind and return to an S-curve
    // once the legs carry the weight. Keep the eye line near horizontal.
    cap.position.set(0,.051-.021*s.open,-.099-.017*s.open);
    cap.rotation.set(s.nod-s.pitch,s.glance,-s.roll*.75,'XYZ');
    mandible.rotation.x=-.22*s.call;
    for(const move of wings)move(s.open,s.flap,s.bend);
    fan(s.brake);
    for(const {limb,feet,side} of legs) {
      limb.rotation.x=-1.17*(1-s.reach);
      limb.rotation.z=side*.056*(1-s.reach);
      feet.rotation.x=(1-s.reach)*.78;
    }
  }
  return {root,pose,dispose(){
    root.removeFromParent();root.traverse(m=>{if(m instanceof THREE.Mesh)m.geometry.dispose()});
    wingInk.dispose();ink.dispose();sheen.dispose();
  }};
}
