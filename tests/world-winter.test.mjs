import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as three from 'three';
import * as branch from '../src/scripts/mountain-world/willow.ts';
import * as crow from '../src/scripts/mountain-world/crow.ts';
import * as motion from '../src/scripts/mountain-world/crow-flight.ts';

const deps={three,'./willow':branch,'./crow':crow,'./crow-flight':motion};
const winter={};
const source=fs.readFileSync(new URL('../src/scripts/mountain-world/winter-visit.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
vm.runInNewContext(compiled,{exports:winter,require:id=>deps[id]});
const eye=new three.Vector3(10.25654,1.624,8.83138);

test('the tea pavilion willow loses its leaves and bows under the snow at the real cliff',()=>{
  const scene=new three.Scene();
  const w=branch.buildWillow(scene);
  const foliage=scene.getObjectByName('Cliff willow · leaves');
  const rime=scene.getObjectByName('Cliff willow · broken mantle');
  const summer=new Date(2027,6,9),snow=new Date(2028,11,14);
  const bare=w.update(0,0,0,3,true,summer).clone();
  assert.ok(foliage.visible&&!rime.visible);
  const light=w.update(0,1,0,3,true,snow).clone();
  assert.ok(!foliage.visible&&rime.visible);
  assert.ok(bare.y-light.y>.03);
  const loaded=w.update(0,1,1,3,true,snow).clone();
  assert.ok(light.y-loaded.y>.07&&light.y-loaded.y<.1);
  assert.ok(eye.distanceTo(loaded)>3&&eye.distanceTo(loaded)<3.5);
  assert.deepEqual(w.update(30,0,0,3,true,snow).toArray(),bare.toArray());
  assert.equal(foliage.visible,false);
  assert.ok(motion.spring(.2)>1);
  assert.ok(Math.abs(motion.spring(2)-1)<.001);
  w.dispose();assert.deepEqual(scene.children,[]);
});

test('the inbound flight clears the bridge even at the bottom of the downstroke',()=>{
  const model=crow.carveCrow(),b=new three.Box3(),pose=motion.folded();
  let count=0;
  for(let t=0;t<=motion.arrivalTime;t+=1/90){
    const {x,y,z,yaw}=motion.flying(t,false,pose);
    if(x<12.4||x>23||z<3.6||z>7.2)continue;
    model.root.position.set(x,y,z);
    model.root.rotation.y=yaw;
    model.pose(pose);
    model.root.updateMatrixWorld(true);
    assert.ok(b.setFromObject(model.root,true).min.y>4.8);
    count++;
  }
  assert.ok(count>30);
  model.dispose();
});

function session(){
  const scene=new three.Scene(),sounds=[];
  const visit=winter.buildWinterVisit(scene,(dx,dz,dust)=>sounds.push({dx,dz,dust}));
  const bird=scene.getObjectByName('负雪堪栖否 · Winter crow');
  const flakes=scene.getObjectByName('Snow settling below the bough');
  let t=0;
  function pass(duration,sitting=true,ice=1,still=false) {
    const n=Math.max(1,Math.ceil(duration*22));
    for(let i=0;i<n;i++)visit.update(t+=duration/n,still?0:duration/n,eye,ice,sitting,still,.38);
    scene.updateMatrixWorld(true);
  }
  return {scene,visit,sounds,pass,bird,flakes};
}

test('a single quiet visit per sitting, with seconds of flight and falling snow on contact',()=>{
  const {scene,visit,sounds,pass,bird,flakes}=session();
  pass(6,false);pass(9,true,0);pass(.85);
  assert.ok(!bird.visible&&!flakes.visible);
  assert.equal(sounds.length,0);
  pass(2);assert.ok(bird.visible&&!flakes.visible);
  assert.ok(bird.position.x>23);
  pass(5.31);assert.ok(bird.visible&&flakes.visible);
  assert.deepEqual(sounds.map(s=>s.dust),[false,false,true]);
  pass(1.4);
  assert.ok(!flakes.visible);
  const at=bird.position.clone();
  assert.ok(Math.abs(at.x-branch.landing[0])<.005);
  assert.ok(at.y>1.54&&at.y<1.62);
  pass(41);
  assert.ok(!bird.visible&&!flakes.visible);
  assert.deepEqual(sounds.map(s=>s.dust),[false,false,true,false,false]);
  pass(12);assert.ok(!bird.visible);
  pass(1,false);pass(2);assert.ok(bird.visible);
  visit.dispose();assert.equal(scene.children.length,0);
});

test('reduced motion gives an already perched bird, no sweep, scattering or audible cue',()=>{
  const {visit,sounds,pass,bird,flakes}=session();
  pass(0,true,1,true);
  assert.ok(bird.visible&&!flakes.visible);
  const position=bird.position.clone();
  pass(1,true,1,true);
  assert.ok(position.equals(bird.position));
  pass(0,false,1,true);
  assert.ok(!bird.visible);
  assert.deepEqual(sounds,[]);
  visit.dispose();
});
