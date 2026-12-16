import * as THREE from 'three';

// The little granite shelf beyond the tea pavilion ends just south of
// z=9.59. Keep the trunk on the rock and the opening to the bridge clear.
export const rootFoot = [13.29,.399,9.428] as const;
export const fork = [13.77,1.623,10.46] as const;
export const landing = [13.53,1.506,9.237] as const;
type Knot = [number,number,number,number]; // plus local radius
const V=THREE.Vector3;
const tau=Math.PI*2;
const L=THREE.MathUtils.lerp;
const damp=THREE.MathUtils.smoothstep;

function layer(){
  const xyz:number[]=[],rgb:number[]=[],faces:number[]=[],offset:number[]=[];
  function dot(p:THREE.Vector3,c:THREE.Color,value:number,delta?:THREE.Vector3){
    xyz.push(p.x,p.y,p.z);
    rgb.push(c.r*value,c.g*value,c.b*value);
    if(delta)offset.push(delta.x,delta.y,delta.z);
    return xyz.length/3-1;
  }
  function build(material:THREE.Material,name:string){
    const shape=new THREE.BufferGeometry();
    const position=new THREE.Float32BufferAttribute(xyz,3);
    shape.setAttribute('position',position);
    shape.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    shape.setIndex(faces);
    shape.computeVertexNormals();
    shape.computeBoundingSphere();
    const mesh=new THREE.Mesh(shape,material);
    mesh.name=name;
    mesh.receiveShadow=true;
    mesh.userData.ignoreAmbientOcclusion=true;
    mesh.userData.ignoreInteractionRay=true;
    if(offset.length)position.setUsage(THREE.DynamicDrawUsage);
    let prior=0;
    function deform(u:number) {
      if(Math.abs(u-prior)<.003||!offset.length)return;
      prior=u;
      for(let i=0;i<xyz.length;i++)position.array[i]=xyz[i]+offset[i]*u;
      position.needsUpdate=true;
    }
    return {mesh,deform};
  }
  return {dot,faces,build};
}

export function buildWillow(scene:THREE.Object3D) {
  let state=711713;
  const rand=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  const group=new THREE.Group();
  group.name='临云茶榭 · 岸柳';
  const arm=new THREE.Group();
  arm.position.set(...fork);
  group.add(arm);
  scene.add(group);
  const woodMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
  const buds=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,side:THREE.DoubleSide});
  const frost=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});
  const oldBrown=new THREE.Color('#725443'),sage=new THREE.Color('#786642');
  woodMat.emissive.setHex(0x18100d);
  const silver=new THREE.Color('#e1edf4'),violet=new THREE.Color('#a9bfd0');
  const fixed=layer(),limb=layer(),rime=layer(),drift=layer(),withes=layer(),foliage=layer();

  // Sweep a skin in a transported frame. Bark grooves run from the
  // root through each twist. Only the upper face carries a cap of snow.
  function branch(path:Knot[],sides:number,n:number,moves=false,pendant=false) {
    const bark=pendant?withes:moves?limb:fixed;
    const snow=moves?drift:rime;
    const pts=path.map(([x,y,z])=>new V(x,y,z));
    const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal');
    const rough=Array.from({length:sides},(_,i)=>(i%2?.9:.66)+rand()*.46);
    const c=oldBrown.clone().lerp(sage,pendant?.57:.08+rand()*.29);
    const side=new V(),last=new V(),up=new V(),tangent=new V(),unit=new V(),spot=new V(),normal=new V();
    const bumps=Math.PI*rand();
    const steps=path[0][3]>.027?12:7;
    const ring=new Float64Array(sides);
    let prev=-1,old=-1;
    for(let i=0;i<=n;i++){
      const u=i/n,s=u*(path.length-1),j=Math.min(pts.length-2,Math.floor(s));
      const p=curve.getPoint(u);
      curve.getTangent(u,tangent);
      // With pendulous whips the world vertical is not a stable normal.
      if(pendant||Math.abs(tangent.y)>.984) {
        if(!i)last.set(.24,0,1);
        side.copy(last).addScaledVector(tangent,-tangent.dot(last)).normalize();
      }else{
        side.set(tangent.z,0,-tangent.x).normalize();
        if(i&&last.dot(side)<0)side.negate();
      }
      last.copy(side); up.crossVectors(tangent,side);
      const radius=L(path[j][3],path[j+1][3],s-j)*(1+.064*Math.sin(u*23+bumps));
      const bend=pendant?sway(p,u):undefined;
      let start=-1;
      const phase=pendant?0:.13*Math.sin(u*7+bumps);
      for(let k=0;k<sides;k++){
        const a=tau*k/sides+phase;
        unit.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
        const r=radius*(.68+.37*rough[k]+.045*Math.sin(k*9+s*8));
        ring[k]=r;
        spot.copy(p).addScaledVector(unit,r);
        const m=bark.dot(spot,c,rough[k]**2*(.71+rand()*.58)*(.87+.30*unit.y),bend);
        if(k===0)start=m;
        if(i){
          const next=(k+1)%sides;
          bark.faces.push(prev+k,prev+next,m,prev+next,start+next,m);
        }
      }
      prev=start;
      if(pendant)continue;
      const free=Math.hypot(p.z-landing[2],p.x-landing[0]);
      const cushion=(.008+Math.sqrt(radius)*.116)*Math.max(0,1-tangent.y*tangent.y)
        *(.75+.19*Math.sin(s*3+bumps)+.096*Math.sin(s*9+bumps)+rand()*.085)*damp(radius,.002,.011)*damp(u,0,.065)*damp(1-u,0,.07)
        *(moves?.062+.938*damp(free,.051,.142):1);
      let aStart=-1;
      const sign=up.y<0?-1:1;
      const angular=tau/sides;
      for(let k=0;k<=steps;k++){
        const a=Math.PI*k/steps,top=Math.sin(a);
        unit.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up,top*sign);
        // Intersect this radial line with the bark polygon, rather
        // than a cylinder. Ice thins out on the nearly vertical wood.
        const j=((a*sign-phase)%tau+tau)/angular;
        const v=Math.floor(j),r0=ring[v%sides],r1=ring[(v+1)%sides];
        const alpha=angular*(j-v);
        const skin=r0*r1*Math.sin(angular)/(r1*Math.sin(angular-alpha)+r0*Math.sin(alpha));
        const slope=damp(unit.y,.17,.62);
        const weight=Math.sqrt(Math.max(0,top))*slope;
        normal.copy(p).addScaledVector(unit,skin*(.67+.24*slope));
        const delta=unit.clone().multiplyScalar(weight*(.234*radius+cushion*.24));
        delta.y+=cushion*weight*(.91+.14*rand());
        const id=snow.dot(normal,k===0||k===steps?violet:silver,.75+.22*weight+.063*rand(),delta);
        if(!k)aStart=id;
        else if(old>=0){
          if(sign>0)snow.faces.push(old+k-1,old+k,id-1,old+k,id,id-1);
          else snow.faces.push(old+k,old+k-1,id-1,id,old+k,id-1);
        }
      }
      old=aStart;
    }
    return curve;
  }

  function sway(p:THREE.Vector3,u:number) {
    return new V(.014+Math.cos(3*p.z)*.024,.008*Math.sin(5*p.x),.062+.025*Math.sin(p.y*4)).multiplyScalar(u*u);
  }

  const leaves=[0x8c984e,0x6b7b42,0x50643c,0xa2a658,0x7e8943].map(n=>new THREE.Color(n));
  function whip(p:THREE.Vector3,length:number,azimuth:number,span:number) {
    const ax=Math.cos(azimuth)*span,az=Math.sin(azimuth)*span;
    const {x,y,z}=p,h=.018+Math.min(.11,length*.12)*rand()**2;
    const a=rand()*.07,b=rand()*.043;
    const knots:Knot[]=[
      [x,y,z,.0048],[x+.42*ax,y+h,z+.42*az,.0041],
      [x+.78*ax,y+h*.7-.016,z+.78*az,.0035],[x+ax,y-.126*length,z+az,.0028],
      [x+ax+.015,y-.39*length,z+az+.018,.0027],[x+ax+a,y-.73*length,z+az+b,.002],
      [x+ax+a-.024,y-length,z+az+b+.04,.00065]];
    const curve=branch(knots,4,22,false,true);
    // Buds remain on bare switches. The few forks break up a brush of
    // parallel lines and turn slightly with the same gust as the tips.
    const copper=new THREE.Color(0x995537);
    for(let n=0;n<5;n++) {
      const t=.34+n*.139+rand()*.063,base=curve.getPoint(t),bend=sway(base,t);
      const side=n%2?1:-1;
      const top=new V(.005*side,-.015,(rand()-.5)*.015).add(base);
      const q=withes.dot(top,copper,1.4,bend);
      for(let j=0;j<4;j++){
        const r=base.clone();r.x+=Math.cos(j*1.571)*.004;r.z+=Math.sin(j*1.571)*.004;
        withes.dot(r,copper,.74+rand()*.5,bend);
        withes.faces.push(q,q+j+1,q+(j+1)%4+1);
      }
    }
    const count=Math.floor(length*12)+3;
    for(let i=1;i<count;i++){
      const t=.21+.79*(i+rand()*.54)/count,stem=curve.getPoint(t);
      const bend=sway(stem,t);
      const a=azimuth+2.57*i;
      const len=.063+.08*rand(),w=.006+.008*rand();
      const end=new V(.64*Math.cos(a),-.7-.51*rand(),.64*Math.sin(a)).normalize().multiplyScalar(len);
      const tip=end.clone().add(stem),mid=stem.clone().addScaledVector(end,.39);
      mid.y+=len*.132;
      const edge=new V(Math.sin(a)*w,.007,-Math.cos(a)*w);
      const col=leaves[Math.floor(rand()*leaves.length)];
      const q=foliage.dot(stem,col,.57,bend);
      foliage.dot(mid.clone().add(edge),col,.85,bend);
      foliage.dot(mid,col,1.18,bend);foliage.dot(mid.clone().sub(edge),col,.69,bend);
      foliage.dot(tip,col,.98,bend);
      foliage.faces.push(q,q+1,q+2,q+1,q+4,q+2,q+2,q+4,q+3,q,q+2,q+3);
    }
  }

  // The silhouette clears the sun wheel from the seat. Only the fine tips
  // cross the mountains. Broken ends take the weight of new willow switches.
  const [fx,fy,fz]=fork;
  branch([[13.267,.164,9.42,.177],[...rootFoot,.159],[13.314,.546,9.516,.111],
    [13.47,.745,9.928,.106],[13.564,.961,10.327,.097],[13.609,1.33,10.401,.105],
    [fx,fy,fz,.086],[13.858,1.851,10.72,.079],[13.893,2.126,10.675,.078],
    [13.79,2.282,10.566,.061],[13.87,2.598,10.362,.048],[13.921,2.752,10.414,.014]],22,59);
  // Spreading toes tie the tree to the same stone seen from the bridge.
  for(const [x,y,z] of [[13.008,.18,9.475],[13.502,.19,9.327],[13.531,.11,9.536],[13.177,.20,9.263]]){
    branch([[13.3,.559,9.541,.061],[13.26,.432,9.421,.059],[(x+13.29)*.5,.403,(9.42+z)*.5,.036],[x,y,z,.016]],7,8);
  }
  branch([[fx,fy,fz,.068],[13.8,1.586,10.153,.048],[13.699,1.481,9.91,.042],
    [13.721,1.503,9.677,.036],[13.556,1.489,9.379,.028],[...landing,.024],
    [13.547,1.552,9.063,.019],[13.64,1.661,8.946,.012],[13.619,1.736,8.889,.002]],11,43,true);
  branch([[13.708,1.478,9.91,.033],[13.495,1.437,9.742,.022],[13.372,1.516,9.698,.016],
    [13.208,1.566,9.549,.009],[13.123,1.658,9.563,.002]],7,17,true);
  branch([[13.54,1.542,9.116,.014],[13.462,1.508,9.018,.008],[13.439,1.605,8.892,.002]],6,8,true);
  branch([[13.72,1.499,9.676,.018],[13.804,1.408,9.625,.009],[13.808,1.418,9.479,.002]],6,8,true);
  const arrays:Knot[][]=[
    [[13.87,2.08,10.65,.061],[14.3,2.223,10.923,.049],[14.58,2.539,11.039,.04],[14.53,2.639,11.313,.026],[14.77,2.778,11.741,.014],[14.83,2.79,12.15,.003]],
    [[14.49,2.442,10.99,.036],[14.73,2.655,10.806,.026],[14.746,2.997,10.647,.014],[14.91,3.279,10.724,.004]],
    [[13.824,2.482,10.451,.037],[13.783,2.757,10.088,.034],[13.68,2.782,9.869,.023],[13.647,2.958,9.596,.016],[13.637,3.038,9.368,.012],[13.61,3.229,9.241,.004]],
    [[13.671,2.807,9.822,.015],[13.44,2.841,9.703,.012],[13.25,2.979,9.881,.006],[13.26,3.061,9.778,.002]],
    [[13.775,1.679,10.515,.044],[13.557,1.783,10.953,.035],[13.521,2.145,11.242,.034],[13.478,2.213,11.52,.031],[13.291,2.443,11.751,.013],[13.362,2.52,12.082,.004]],
    [[13.481,2.213,11.52,.017],[13.701,2.129,11.746,.015],[13.844,2.213,11.976,.01],[13.81,2.281,12.084,.002]],
    [[13.81,2.266,10.57,.037],[13.524,2.368,10.57,.032],[13.418,2.654,10.539,.021],[13.238,2.809,10.203,.014],[13.178,2.97,10.135,.002]],
    [[13.573,1.145,10.37,.034],[13.473,1.263,10.714,.029],[13.372,1.191,11.151,.021],[13.493,1.36,11.42,.009],[13.435,1.46,11.47,.002]],
    [[13.918,2.053,10.69,.043],[14.315,2.149,10.328,.033],[14.546,2.339,10.245,.022],[14.806,2.446,10.012,.016],[14.9,2.536,9.963,.003]],
    [[13.855,2.545,10.394,.032],[13.961,2.945,10.541,.026],[13.873,3.336,10.48,.022],[13.992,3.518,10.276,.013],[13.982,3.72,10.196,.004]],
  ];
  for(const [index,path] of arrays.entries()){
    const curve=branch(path,8,(path.length-1)*7);
    const sprays=index===2?3:index===3?3:index===8?4:6;
    for(let i=0;i<sprays;i++){
      const point=curve.getPoint(.34+.64*(i+rand()*.7)/sprays);
      const span=.11+rand()*.274;
      const len=(index===2||index===3?.36:.67)*(.34+rand()*1.58);
      whip(point,len,.21+i*2.51+index,span);
      if(rand()>.45)whip(point,len*.72,i*2.51+index+.86,span*.76);
    }
  }

  const stem=fixed.build(woodMat,'Cliff willow · sapwood');
  const tip=limb.build(woodMat,'Cliff willow · loaded branch');
  const mainSnow=rime.build(frost,'Cliff willow · mantled bark');
  const tipSnow=drift.build(frost,'Cliff willow · broken mantle');
  const shoots=withes.build(woodMat,'Cliff willow · shoots');
  const green=foliage.build(buds,'Cliff willow · leaves');
  for(const o of [stem,mainSnow,shoots,green])group.add(o.mesh);
  for(const o of [tip,tipSnow]){o.mesh.position.sub(arm.position);arm.add(o.mesh)}
  stem.mesh.castShadow=true;
  tip.mesh.castShadow=true;
  const summer=new THREE.Color(0xd4e585);
  const autumn=new THREE.Color(0xf6bd6e);
  let month=-1,oldIce=-1,last=0,spring=0;
  const perch=new V(...landing).sub(arm.position);
  perch.y+=.025;
  const contact=new V();
  function update(time:number,ice:number,load:number,distance:number,still:boolean,date:Date) {
    if(Math.abs(oldIce-ice)>.008||month!==date.getMonth()){
      oldIce=ice;
      month=date.getMonth();
      green.mesh.visible=month>=2&&month<=10&&ice<.22;
      buds.color.copy(month<8?summer:autumn);
      tipSnow.mesh.visible=mainSnow.mesh.visible=ice>.05;
      mainSnow.deform(ice);
      tipSnow.deform(ice);
    }
    if(still)spring=0;
    else if(distance<19&&Math.abs(last-time)>.053) {
      last=time;
      spring=.56*Math.sin(.89*time)+.41*Math.sin(1.36*time+.7)+.12*Math.cos(2.28*time);
    }
    if(distance<19){
      shoots.deform(spring);
      if(green.mesh.visible)green.deform(spring);
    }
    arm.rotation.x=-ice*.031-load*.064+spring*.009;
    return contact.copy(perch).applyEuler(arm.rotation).add(arm.position);
  }
  return {
    group,update,
    dispose(){
      group.removeFromParent();
      for(const o of [stem,tip,mainSnow,tipSnow,shoots,green])o.mesh.geometry.dispose();
      woodMat.dispose();frost.dispose();buds.dispose();
    },
  };
}
