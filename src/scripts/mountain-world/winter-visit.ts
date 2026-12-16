import * as THREE from 'three';
import {buildWillow,rootFoot} from './willow';
import {carveCrow} from './crow';
import {arrivalTime,departureTime,ease,flying,folded,listen,spring} from './crow-flight';

/** A quiet seat makes the visit possible. Walk away and the branch
 * springs back. No wall-clock catch-up while a manuscript is open. */
export function buildWinterVisit(scene:THREE.Scene,sound?:(dx:number,dz:number,powder:boolean)=>void) {
  const willow=buildWillow(scene);
  const bird=carveCrow();scene.add(bird.root);
  bird.root.visible=false;
  const s=folded();
  let nextDate=0,date=new Date();
  let resting=0,approach=-1,sinceLanding=-1,leaving=-1,finished=false;
  const powder=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xe6f1ff}),37);
  powder.visible=false;powder.frustumCulled=false;
  powder.name='Snow settling below the bough';
  powder.userData.ignoreInteractionRay=powder.userData.ignoreAmbientOcclusion=true;
  const snowOrigin=new THREE.Vector3();
  const m=new THREE.Matrix4();
  scene.add(powder);
  function scatter(t:number,night:number) {
    powder.visible=t>0&&t<.85;
    if(!powder.visible)return;
    powder.material.color.setHex(0xe6f1ff).multiplyScalar(1-.88*night);
    for(let i=0;i<powder.count;i++){
      const u=Math.max(0,t-.013*(i%9)),p=i*13.72;
      const x=(.095+.51*u)*Math.cos(p),z=(.112+.41*u)*Math.sin(p);
      const y=(.165-u*4.9)*u-.021;
      const r=u>0?(.004+.009*(.5+.5*Math.sin(i*745.25)))*(1-ease((t-.48)/.37)):0;
      m.makeScale(r*.85,r*.74,r*1.07);
      m.setPosition(snowOrigin.x+x,snowOrigin.y+y,snowOrigin.z+z);
      powder.setMatrixAt(i,m);
    }
    powder.instanceMatrix.needsUpdate=true;
  }
  function update(time:number,delta:number,eye:THREE.Vector3,ice:number,sitting:boolean,still:boolean,night:number) {
    if(Date.now()>=nextDate){date=new Date();nextDate=date.getTime()+60000}
    const distance=Math.hypot(eye.x-rootFoot[0],eye.z-rootFoot[2]);
    const curious=sitting&&ice>.53;
    if(!curious&&approach<0){resting=0;finished=false}
    if(curious&&!finished&&approach<0){
      resting+=delta;
      if(resting>1.15||still)approach=0;
    }
    const before=approach,lastLeave=leaving;
    if(still){
      approach=curious?arrivalTime+1:-1;
      sinceLanding=curious?1:-1;leaving=-1;
    }else if(approach>=0){
      approach+=delta;
      sinceLanding=approach-arrivalTime;
      if(leaving<0&&sinceLanding>.56&&(!sitting||ice<.35||sinceLanding>31))leaving=0;
      if(leaving>=0)leaving+=delta;
      if(leaving>.84+departureTime) {
        approach=sinceLanding=leaving=-1;
        finished=true;
      }
    }
    let load=0;
    if(sinceLanding>=0)load=spring(sinceLanding)-spring(leaving-.84);
    const contact=willow.update(time,ice,load,distance,still,date);
    bird.root.visible=approach>=0;
    if(!bird.root.visible){powder.visible=false;return}
    if(sinceLanding<0)snowOrigin.copy(contact);
    scatter(still||ice<.2?-1:sinceLanding,night);
    if(sinceLanding<0||leaving>=.84){
      const out=leaving>=.84;
      const point=flying(out?leaving-.84:approach,out,s);
      const speed=Math.min(1,point.speed/4);
      bird.root.position.set(point.x,point.y+.018*Math.sin(approach*19)*speed,point.z);
      bird.root.rotation.y=point.yaw;
    }else{
      listen(sinceLanding,s);
      // First both claws meet the snow. A recoil travels through
      // the hock. A short hop turns the body before the next push.
      const turn=ease((leaving-.22)/.38);
      const leap=Math.sin(turn*Math.PI);
      const open=ease((leaving-.52)/.32);
      const crouch=Math.sin(Math.PI*ease((leaving-.61)/.23));
      s.open=Math.max(s.open,open);s.flap+=open*.88;
      s.bend-=open*.22;s.brake=Math.max(s.brake,open);
      s.pitch+=.10*open-.2*crouch;
      if(leaving>=0){
        s.glance+=(.04-s.glance)*ease(leaving/.23);
        s.nod+=.18*turn;
      }
      bird.root.position.copy(contact);
      bird.root.position.y+=.165+.049*leap-.002*crouch;
      bird.root.rotation.y=2.16+.17*ease(sinceLanding/.47)-1.93*turn;
    }
    bird.pose(s);
    if(sound&&!still&&distance<11&&delta>0){
      // Trigger on crossing, not by wall clock. A long frame gives a
      // single brush of air. Pausing the court also pauses the flight.
      const beat=(t:number)=>before<t&&approach>=t;
      const away=(t:number)=>lastLeave<t&&leaving>=t;
      const dust=ice>.36&&beat(arrivalTime+.048);
      if(dust||beat(arrivalTime-.59)||beat(arrivalTime-.34)||away(.856)||away(1.1)){
        sound(bird.root.position.x-eye.x,bird.root.position.z-eye.z,dust);
      }
    }
  }
  return {update,dispose(){
    willow.dispose();bird.dispose();powder.removeFromParent();
    powder.geometry.dispose();powder.material.dispose();powder.dispose();
  }};
}
