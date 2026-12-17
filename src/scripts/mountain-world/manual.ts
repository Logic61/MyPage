import { pianoInput, pianoPitch } from './piano-map';
import * as THREE from 'three';
import { architecturalBlock } from './environment-geometry';

/** Two instanced ranks per keyboard. A pin stays still when the key dips.
 * Both compass and pivot are measured from the physical case. */
export function manual(keys:THREE.Group,natural:THREE.Material,sharp:THREE.Material,
                       design:'upright'|'virginal') {
  const short=design==='virginal';
  const [low,high,count,step,origin,level,balance,length]=short?
    [36,84,29,.0226,.147,.735,.172,.133]:
    [21,108,52,.02352,0,.729,.17,.178];
  const naturals=new THREE.InstancedMesh(architecturalBlock(step-(short?.00168:.00118),.034,length,short?.0014:.0009),natural,count);
  const sharps=new THREE.InstancedMesh(architecturalBlock(.0138,.022,length*.584,.0015),sharp,high-low+1-count);
  const pivot=new THREE.Object3D();
  keys.add(naturals,sharps);
  for(const rank of [naturals,sharps]){
    rank.receiveShadow=true;
    rank.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  let white=0,black=0;
  const pins:{rank:THREE.InstancedMesh;index:number;x:number;y:number;arm:number;midi:number}[]=[];
  for(let midi=low;midi<=high;midi++){
    const note=midi%12, accidental=[1,3,6,8,10].includes(note);
    if(!accidental){
      const x=origin+(white-(count-1)/2)*step;
      pins.push({rank:naturals,index:white++,x,y:level,arm:length*.5,midi});
    } else {
      const shift=(note===1||note===6)?-.002:note===8?0:.002;
      const x=origin+(white-count/2)*step+shift;
      pins.push({rank:sharps,index:black++,x,y:level+.025,arm:length*.292,midi});
    }
  }
  const last=new Float32Array(109).fill(-1);
  for(const rank of [naturals,sharps])rank.userData.notes=pins.filter(p=>p.rank===rank).map(p=>p.midi);
  function press(heights?:Float32Array,hand?:Float32Array){
    let changed=false;
    for(const pin of pins){
      const lift=Math.max(heights?.[pin.midi]??0,hand?.[pin.midi]??0);
      if(last[pin.midi]===lift)continue;
      last[pin.midi]=lift;
      const r=lift*(pin.rank===naturals ? .056 : .076);
      pivot.rotation.x=r;
      pivot.position.set(pin.x,pin.y-pin.arm*Math.sin(r),balance+pin.arm*Math.cos(r));
      pivot.updateMatrix();pin.rank.setMatrixAt(pin.index,pivot.matrix);changed=true;
    }
    if(changed)naturals.instanceMatrix.needsUpdate=sharps.instanceMatrix.needsUpdate=true;
  }
  press();
  return press;
}

/** A pointer owns its note until lifted or cancelled. Cast against the
 * visible instanced keycaps only, after sitting at the stool, so that glissandi
 * and chords cannot drag the view. A gesture begun above them still can. */
export function seatInput(keys:THREE.Group,shortKeys:THREE.Group,roll?:import('./roll-desk').UprightRoll){
  const ray=new THREE.Raycaster(),point=new THREE.Vector2();
  const touches=new Set<number>(),input=pianoInput();
  ray.near=.035;ray.far=1.62;
  function pick(event:PointerEvent,canvas:HTMLCanvasElement,camera:THREE.Camera){
    const b=canvas.getBoundingClientRect();
    point.set(2*(event.clientX-b.left)/b.width-1,1-2*(event.clientY-b.top)/b.height);
    ray.setFromCamera(point,camera);
    const manual=roll?.virginal?shortKeys:keys;
    const hit=ray.intersectObjects(manual.children,false)[0];
    if(hit?.instanceId!==undefined)return hit.object.userData.notes[hit.instanceId] as number;
  }
  return {
    prepare(){roll?.bench.prepare();},
    down(event:PointerEvent,canvas:HTMLCanvasElement,camera:THREE.Camera){
      if(!roll||event.button!==0)return false;
      const note=pick(event,canvas,camera);
      if(note===undefined)return false;
      touches.add(event.pointerId);
      canvas.setPointerCapture(event.pointerId);
      roll.bench.play('ptr'+event.pointerId,note);return true;
    },
    move(event:PointerEvent,canvas:HTMLCanvasElement,camera:THREE.Camera){
      if(!touches.has(event.pointerId))return false;
      roll?.bench.play('ptr'+event.pointerId,pick(event,canvas,camera));
      return true;
    },
    up(id:number){
      if(!touches.delete(id))return false;
      roll?.bench.play('ptr'+id);
      return true;
    },
    type(event:KeyboardEvent,canvas?:HTMLCanvasElement){
      const {code,shift,sharp}=input.update(event);
      if(canvas)canvas.toggleAttribute('data-piano-shift',sharp);
      const pitch=pianoPitch(code,sharp);
      if(shift)return true;
      if(!roll||pitch===undefined)return false;
      if(event.type==='keyup')roll.bench.play(code);
      else if(!event.repeat)roll.bench.play(code,pitch);
      return true;
    },
    clear(canvas:HTMLCanvasElement){
      input.clear();canvas.removeAttribute?.('data-piano-shift');
      for(const id of touches)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
      touches.clear();roll?.bench.release();
    },
  };
}
