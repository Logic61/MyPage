import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { architecturalBlock } from './environment-geometry';

/** Bake a static group in its own frame, one draw per finish. Owners of
 * moving parts, instanced cap tiles or pickable objects keep separate groups. */
export function batch(group:THREE.Group) {
  group.updateWorldMatrix(true,true);
  const inverse=group.matrixWorld.clone().invert();
  const parts=new Map<THREE.Material,THREE.BufferGeometry[]>();
  group.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const material=o.material as THREE.Material;
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry;
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
    if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(!(material instanceof THREE.MeshStandardMaterial && material.vertexColors))g.deleteAttribute('color');
    else if(!g.attributes.color)g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));
    for(const key of Object.keys(g.attributes))if(!['position','normal','uv','color'].includes(key))g.deleteAttribute(key);
    if(!parts.has(material))parts.set(material,[]);
    parts.get(material)!.push(g);
    if(o.geometry!==g)o.geometry.dispose();
  });
  group.clear();
  for(const [m,list] of parts){
    const combined=mergeGeometries(list,false);
    list.forEach(g=>g.dispose());
    const mesh=new THREE.Mesh(combined,m);mesh.receiveShadow=mesh.castShadow=true;
    mesh.name=group.name;
    group.add(mesh);
  }
}

const V=THREE.Vector3;

/** Lay out joinery in metres. Keep tiny joints sharp, bevel edges that catch daylight. */
export function joinery(parent: THREE.Group) {
  function put(material:THREE.Material, geometry:THREE.BufferGeometry, x:number, y:number, z:number) {
    const m=new THREE.Mesh(geometry,material);
    m.position.set(x,y,z);
    m.castShadow=m.receiveShadow=true;
    parent.add(m);
    return m;
  }
  function block(m:THREE.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=0) {
    return put(m, r ? architecturalBlock(w,h,d,r) : new THREE.BoxGeometry(w,h,d), x,y,z);
  }
  function beam(m:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,w:number,h=w,r=0) {
    const p=a.clone().lerp(b,.5);
    const part=block(m,p.x,p.y,p.z,w,h,a.distanceTo(b),r);
    part.quaternion.setFromUnitVectors(new V(0,0,1),b.clone().sub(a).normalize());
    return part;
  }
  function turned(m:THREE.Material,x:number,y:number,z:number,profile:number[][],segments=16) {
    return put(m,new THREE.LatheGeometry(profile.map(([radius,height])=>new THREE.Vector2(radius,height)),segments),x,y,z);
  }
  function cylinder(m:THREE.Material,x:number,y:number,z:number,r:number,h:number,n=16) {
    return put(m,new THREE.CylinderGeometry(r,r,h,n),x,y,z);
  }
  function dowel(m:THREE.Material,a:THREE.Vector3,b:THREE.Vector3,r:number,n=10) {
    const mid=a.clone().lerp(b,.5);
    const part=cylinder(m,mid.x,mid.y,mid.z,r,b.distanceTo(a),n);
    part.quaternion.setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize());
    return part;
  }
  return {put,block,beam,turned,cylinder,dowel};
}

export function panelTexture(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  if (ctx) paint(ctx);
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
