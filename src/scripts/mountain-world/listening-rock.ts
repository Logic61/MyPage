import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { branchGeometry, distanceIndex, gridSurface, seeded } from './environment-geometry';
import { branchWind } from './pine-grove';
import type { SurfaceLibrary } from './materials';

const V=THREE.Vector3;
export function growCliff(parent:THREE.Group, library:SurfaceLibrary, base:string, coarse:boolean, deckEdge:number, shore:'west'|'east'='west') {
  const east=shore==='east';
  const crag = library.material('stone',{worldScale:.27,normalScale:.68,roughness:.97});
  crag.vertexColors=true;
  const bind=crag.onBeforeCompile;
  crag.onBeforeCompile=(shader,renderer)=>{
    bind.call(crag,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
      #include <fog_fragment>
      float ledgeMist = smoothstep(3.0,17.0,-vSurfaceWorldPosition.y+1.6*sin(vSurfaceWorldPosition.x*.64));
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, ledgeMist);
      #endif
      if(ledgeMist>.99) discard;
    `);
  };
  crag.customProgramCacheKey=()=> 'listening-granite';
  const rockParts:THREE.BufferGeometry[]=[], limbs:THREE.BufferGeometry[]=[];
  const rand=seeded(east?6721:5429),green=new THREE.Color('#778d69'),shade=new THREE.Color('#929aab');
  function spur(x:number,z:number,y:number,rx:number,rz:number,tilt:number,bottom=-19) {
    const n=coarse?12:18,seed=rand()*5,position:number[]=[],color:number[]=[],index:number[]=[];
    // Vertical joints are correlated down a face. The cap flattens and gathers lichen.
    const profile=[[0,0],[.056,.002],[.44,.006],[.76,.031],[.94,.064],[.995,.11],
        [1,.165],[.941,.224],[.985,.347],[.92,.42],[.94,.64],[.71,.89],[.48,1]];
    for(const [j,[reach,fall]] of profile.entries())for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2+.03*Math.sin(j+seed),h=y+(bottom-y)*fall;
      const flute=.085*Math.cos(a*5+seed)+.078*Math.sin(a*8+seed)+.128*(rand()-.5);
      const r=(1+flute)*reach;
      position.push(x+rx*(r*Math.cos(a)+tilt*fall),h+reach*.13*(Math.sin(a*4)+rand()-.5),z+r*rz*Math.sin(a));
      const tone=shade.clone().lerp(green,Math.max(0,1-7*fall)).multiplyScalar((.67+rand()*.48+flute*1.21)*(j===8?.75:1));
      color.push(tone.r,tone.g,tone.b);
      const p=j*n+i,q=j*n+(i+1)%n;
      if(j)index.push(p-n,q-n,p,p,q-n,q);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(position.length/3*2),2));
    g.setIndex(index);g.computeVertexNormals();rockParts.push(g);
  }
  if (east) {
    // A narrow buttress carries the intermediate landing. The long house is
    // founded on three joined shelves, with the joists visible from below.
    spur(26,-2.87,-1.50,1.25,1.47,-.4);
    spur(26,-5.97,-2.34,1.56,2.06,.27);
    for (const dx of [-4.08,0,4.08]) {
      spur(26+dx,-12.15,-2.22,3,5.22,.19*dx);
      for(const z of [-15.55,-8.75]) spur(26+dx,z,-2.42,2.11,1.63,rand()-.5);
    }
    for(let i=0;i<21;i++){
      const a=i*Math.PI*2/21;
      spur(26+Math.cos(a)*6.3,-12.15+Math.sin(a)*4.9,-2.45-rand()*3,.68+rand(),.72+rand(),.5-rand());
    }
    spur(29.24,-4.29,-.32,1.41,1.88,-.3);
    spur(30.15,-5.18,.82,1.09,1.31,.72);
    spur(28.77,-2.83,-1.14,.83,1.03,.09);
    spur(19.23,-14.85,-1.33,1.21,2.03,.13);
    spur(18.51,-15.75,-.37,1.15,1.28,.43);
  } else {
  spur(-23,-7.75,1.61,4.41,4.44,.24);
  spur(-23.1,4.65,-.42,2.33,2.53,.53);
  spur(-22.8,1.61,.01,1.53,2.37,-.09);
  spur(-23.3,-2.51,1.26,1.85,2.94,.3);
  spur(-26.62,.48,4.16,2.12,2.98,.16);
  spur(-27.63,-2.04,6.13,2.01,2.56,.36);
  spur(-25.54,2.86,1.09,1.34,1.18,-.01);
  spur(-19.22,-10.18,1.78,1.24,1.95,-.41);
  for(let i=0;i<23;i++){
    const a=2*Math.PI*i/23,r=3.1+rand()*.95;
    spur(-23+Math.cos(a)*r,-8+Math.sin(a)*r,1.15-rand()*4,.6+rand()*.98,.55+rand()*.68,rand()-.5);
  }
  for(let i=0;i<11;i++) {
    const z=-2.7+i*.57;
    spur(-25.26-rand()*.49,z,1.23+rand()*2.1,.50+rand()*.44,.53+rand()*.47,-.8,-5.7);
  }
  }
  const rock=new THREE.Mesh(mergeGeometries(rockParts),crag);
  rockParts.forEach(g=>g.dispose());rock.name=east?'Shale shelves below the lantern house':'Jointed granite below the listening room';
  rock.receiveShadow=rock.castShadow=true;parent.add(rock);
  const bark=library.material('bark',{normalScale:.53});
  const clock={value:0};
  // Reserve the alpha-map variant while both cliff pines are hidden. Without
  // a map, a late bough has to relink in the middle of the first frame.
  const sprig=new THREE.Texture();
  const blades=new THREE.MeshStandardMaterial({color:0xb1bc90,map:sprig,alphaTest:.21,side:THREE.DoubleSide,roughness:.87});
  branchWind(blades,clock,'x',.061);
  const matrices:THREE.Matrix4[]=[],colors:THREE.Color[]=[];
  const fan=gridSurface(6,3,(u,v)=>new V(u,.46*(v-.13)+.126*Math.sin(u*3.3),.21*(v-.13)));
  const dummy=new THREE.Object3D();
  function branch(points:THREE.Vector3[],r:number,d:number) {
    limbs.push(branchGeometry(points,r,d,points.length*3,7));
  }
  const needle=new V();
  const vertices=fan.getAttribute('position');
  function pine(x:number,y:number,z:number,H:number,bend:number, besideWalk=false) {
    const path=Array.from({length:8},(_,i)=>{
      const t=i/7;
      return new V(x+bend*(t+.21*Math.sin(4*t))+.13*Math.sin(13*t),y-.32+t*H,z+.28*Math.sin(7*t));
    });
    branch(path,H*.049,.022);
    const trunk=new THREE.CatmullRomCurve3(path);
    for(let i=0;i<19;i++){
      const f=.32+i*.036,angle=i*2.39+rand()*.57;
      const pt=trunk.getPointAt(f),axis=new V(Math.cos(angle),0,Math.sin(angle));
      // Train low branches away from the outer walk. Leave the high crown
      // overhanging and keep the full fan, even with the strongest gust.
      const trim = besideWalk && pt.y < 5.15;
      const reach=(1-f*f*f)*H*(.24+.32*rand());
      const l=trim && axis.x<0 ? Math.min(reach, (pt.x-deckEdge-.31)/-axis.x) : reach;
      const elbow=pt.clone().addScaledVector(axis,l*.5);elbow.y-=.16;
      const end=pt.clone().addScaledVector(axis,l);end.y+=.19*rand();
      branch([pt,elbow,end],.018+l*.022,.008);
      for(let j=0;j<5;j++){
        const mid=elbow.clone().lerp(end,j*.241),heading=angle+(j%2-0.5)*1.42;
        const tip=mid.clone().add(new V(Math.cos(heading),.26,Math.sin(heading)).multiplyScalar(.28*l+.055));
        if(trim) tip.x=Math.max(tip.x,deckEdge+.24);
        branch([mid,tip],.018,.005);
        for(let k=0;k<(coarse?5:9);k++){
          dummy.position.lerpVectors(mid,tip,rand());
          dummy.rotation.set(rand()*1.84-.91,-heading+rand()*1.9-.95,.09+rand()*.21,'YXZ');
          dummy.scale.setScalar(H*(.118+rand()*.104));dummy.updateMatrix();
          if(trim) {
            let minX=dummy.position.x;
            for(let v=0;v<vertices.count;v++) {
              minX=Math.min(minX,needle.fromBufferAttribute(vertices,v).applyMatrix4(dummy.matrix).x);
            }
            if(minX<deckEdge+.07) {
              dummy.scale.multiplyScalar((dummy.position.x-deckEdge-.07)/(dummy.position.x-minX));
              dummy.updateMatrix();
            }
          }
          matrices.push(dummy.matrix.clone());
          colors.push(new THREE.Color(0xb5c0ae).multiplyScalar(.65+.56*rand()));
        }
      }
    }
  }
  if(east) {
    pine(29.97,.83,-5.16,4.83,-.95,true);
    pine(28.92,-.35,-3.91,2.42,-.43,true);
    pine(18.49,-.37,-15.72,3.86,-1.67);
  } else {
    pine(-26.48,4.14,.38,4.75,1.06);
    pine(-27.83,6.1,-2.28,3.7,-1.56);
    pine(-18.98,1.68,-10.2,4.66,1.08,true);
    pine(-25.34,1.09,2.68,1.81,1.07);
  }
  const tree=new THREE.Mesh(mergeGeometries(limbs),bark);
  tree.castShadow=tree.receiveShadow=true;parent.add(tree);
  limbs.forEach(g=>g.dispose());
  const leaves=new THREE.InstancedMesh(fan,blades,matrices.length);leaves.visible=false;
  const outline:number[]=[];
  for(let i=0;i<6;i+=2)outline.push(i,i+2,i+21,i+2,i+23,i+21);
  distanceIndex(leaves,outline,21,east?26:-24,east?-8:0);
  leaves.name='Outer cliff pine sprays';
  matrices.forEach((m,i)=>{leaves.setMatrixAt(i,m);leaves.setColorAt(i,colors[i]);});
  leaves.castShadow=leaves.receiveShadow=true;
  leaves.userData.ignoreAmbientOcclusion=leaves.userData.ignoreInteractionRay=true;
  parent.add(leaves);
  let disposed=false;
  const maps:THREE.Texture[]=[];
  for(const [file,m] of [['cloud-pass-granite',crag],['pine-bark-color',bark],['pine-bough',blades]] as const) {
    void library.print(base+'/world/'+file+'.webp').then(t=>{
      if(disposed){t.dispose();return;}
      if(m!==blades) t.wrapS=t.wrapT=THREE.RepeatWrapping;
      else leaves.visible=true;
      t.anisotropy=4;t.colorSpace=THREE.SRGBColorSpace;maps.push(t);m.map=t;m.needsUpdate=true;
    }).catch(()=>{ /* Keep the stone and bark, omit unmasked pine fans. */ });
  }
  return {
    update(time:number,reduced:boolean){if(!reduced)clock.value=time;},
    dispose(){disposed=true;leaves.dispose();maps.forEach(t=>t.dispose());sprig.dispose();blades.dispose();crag.dispose();bark.dispose();}
  };
}
