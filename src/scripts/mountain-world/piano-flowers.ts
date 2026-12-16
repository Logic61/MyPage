import * as THREE from 'three';
import { joinery } from './joinery';
import { gridSurface, seeded } from './environment-geometry';
import type { Finishes } from './lantern-finishes';

const V=THREE.Vector3;

/** Three flower heads after the red spider lilies along the Hangzhou path.
 * Six recurved petals and longer stamens grow from each umbel. No leaves
 * through the vase neck during the flowering stage. */
export function spiderLilies(room:THREE.Group,m:Finishes,x:number,y:number,z:number) {
  const {turned,put}=joinery(room);
  const glaze=m.keep(new THREE.MeshStandardMaterial({color:0x62958d,metalness:.15,roughness:.27,emissive:0x0a1514}));
  const stem=m.keep(new THREE.MeshStandardMaterial({color:0x5a6736,roughness:.62}));
  const petals=[0xc53029,0xde4527].map(color=>m.keep(new THREE.MeshStandardMaterial({
    color,emissive:color,emissiveIntensity:.28,roughness:.69,side:THREE.DoubleSide})));
  const pollen=m.keep(new THREE.MeshStandardMaterial({color:0xffb45b,roughness:.73,emissive:0xcd6a2e,emissiveIntensity:.37}));
  turned(glaze,x,y,z,[[.036,0],[.037,.013],[.044,.021],[.061,.06],[.062,.083],[.052,.101],
    [.033,.129],[.019,.165],[.018,.183],[.023,.196],[.023,.199],[.019,.199],[.016,.184],[.016,.161],[0,.146]],24);
  turned(m.gold,x,y+.194,z,[[.022,0],[.024,.002],[.024,.005],[.022,.006]],24);
  const rand=seeded(828);
  function thread(finish:THREE.Material,start:THREE.Vector3,knee:THREE.Vector3,tip:THREE.Vector3,r:number) {
    put(finish,new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(start,knee,tip),7,r,4),x,y,z);
  }
  for(const [i,bloom] of [new V(-.061,.42,.006),new V(.036,.502,-.012),new V(.089,.381,.023)].entries()){
    thread(stem,new V(0,.14,0),new V((i-1)*.003,.33,-.021),bloom,.003);
    for(let n=0;n<5;n++){
      const a=n*2*Math.PI/5+i*.58;
      const along=new V(Math.cos(a),.5,Math.sin(a)),axis=new V(-Math.sin(a),0,Math.cos(a));
      const tip=bloom.clone().addScaledVector(along,.039+.006*rand());
      thread(stem,bloom,bloom.clone().addScaledVector(along,.016),tip,.0014);
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3;
        const r=axis.clone().multiplyScalar(Math.cos(angle)).add(new V(0,Math.sin(angle),0));
        const hue=petals[Math.round(rand())];
        const petal=gridSurface(8,2,(u,v)=>{
          const s=Math.sin(u*Math.PI);
          const alongLength=.051*Math.sin(u*2.66);
          const curl=.026*Math.pow(u,.67)+.016*(1-Math.cos(u*Math.PI));
          const p=tip.clone().addScaledVector(along,alongLength).addScaledVector(r,curl);
          p.y+=.008*Math.sin(u*4);
          return p.addScaledVector(new V().crossVectors(r,along).normalize(),(.5-v)*s*(.008+.0021*Math.sin(23*u)));
        });
        put(hue,petal,x,y,z);
        if(j%2===0){
          const end=tip.clone().addScaledVector(along,.073).addScaledVector(r,.038);
          end.y+=.049+rand()*.011;
          const mid=tip.clone().lerp(end,.52);mid.y-=.048;
          thread(petals[1],tip,mid,end,.00081);
          put(pollen,new THREE.SphereGeometry(.00165,5,3),x+end.x,y+end.y,z+end.z).scale.x=1.96;
        }
      }
    }
  }
}
