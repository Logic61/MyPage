import * as THREE from 'three';
import type { createFurnishingInk } from './furnishing-ink';
import type { ScreenArtwork } from './furnishing-design';
import { POOL_LAMP } from './water-court';
import type { Collider, Interaction } from './types';

/** The editable Blender assemblies carry their own metres, orientations and rotation pivots. */
export function bindScholarRooms(model: THREE.Object3D, ink: ReturnType<typeof createFurnishingInk>,
  artwork: ScreenArtwork, colliders: Collider[], interactions: Interaction[]) {
  model.updateWorldMatrix(true, true);
  function fixture(name: string) {
    const object = model.getObjectByName(name);
    if (!object) throw new Error('Missing Blender furnishing: ' + name);
    return object;
  }
  const cabinet = fixture('ArchiveCabinet'), volume = fixture('ArchiveVolume');
  const desk = fixture('WritingDesk'), screen = fixture('MoonScreen'), scroll = fixture('BiographyScroll');
  const workbench = fixture('SurveyBench'), instrument = fixture('ArmillaryAxis'), chart = fixture('ProjectChart');
  const outer = fixture('ArmillaryOuter'), middle = fixture('ArmillaryMiddle'), inner = fixture('ArmillaryInner');
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const anchor = (object: THREE.Object3D) => object.getWorldPosition(new THREE.Vector3());
  const shelf = anchor(cabinet), writing = anchor(desk), moon = anchor(screen), east = anchor(workbench);
  const manuscript = anchor(scroll);
  colliders.push(
    {x:shelf.x, z:shelf.z, halfX:.30, halfZ:1.43},
    {x:writing.x, z:writing.z, halfX:1.54, halfZ:.64},
    {x:writing.x, z:writing.z-1.01, halfX:.28, halfZ:.26},
    {x:moon.x, z:moon.z-.14, halfX:1.64, halfZ:.26},
    {x:east.x+.17, z:east.z, halfX:.72, halfZ:1.17},
  );
  let bookOpen = false, impulse = 0, angle = 0;
  const baseZ = volume.position.z, middleYaw = middle.rotation.y, innerRoll = inner.rotation.z;
  interactions.push(
    {id:'books', kind:'books', label:'取一卷书', labelEn:'Browse the library', radius:2.15,
      position:cabinet.localToWorld(v(-.117,.87,.173)), approach:v(shelf.x+1.85,shelf.y,shelf.z+.18),
      meshes:[cabinet], activate:()=>{ bookOpen = true; }},
    {id:'about', kind:'about', label:'展读简历', labelEn:'Read the CV', radius:2.75,
      position:scroll.localToWorld(v(0,.09,.02)), approach:v(manuscript.x,writing.y,manuscript.z+2.14), meshes:[scroll]},
    {id:'projects', kind:'projects', label:'翻阅项目', labelEn:'Explore projects', radius:2.45,
      position:anchor(outer), approach:v(east.x-1.85,east.y,east.z),
      meshes:[instrument,chart], activate:()=>{ impulse = 2.7; }},
  );

  const fields = new Map<string, THREE.MeshStandardMaterial>();
  model.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      if (mat instanceof THREE.MeshStandardMaterial) fields.set(mat.name, mat);
    }
  });
  const restore: (() => void)[] = [];
  let disposed = false;
  function mount(name: string, art: THREE.Texture) {
    const field = fields.get(name);
    if (!field?.map) throw new Error('Missing UV-mapped manuscript: ' + name);
    // Keep the glTF UV transform and sampler. GLTFLoader uses top-down coordinates.
    const printed = field.map.clone(), original = field.map;
    printed.source = art.source;
    printed.flipY = false;
    printed.colorSpace = THREE.SRGBColorSpace;
    printed.anisotropy = Math.max(printed.anisotropy, art.anisotropy);
    printed.needsUpdate = true;
    field.color.set(0xffffff);
    field.map = printed;
    restore.push(() => { field.map = original; printed.dispose(); });
    return printed;
  }
  mount('InkChart', ink.page('schematic'));
  mount('InkNotes', ink.page('notes'));
  mount('InkVerse', ink.page('poem'));
  mount('InkPoem', ink.page('scroll'));
  mount('InkTitles', ink.bookAtlas);
  const portrait = mount('InkPortrait', ink.portraitTexture);
  const painting = mount('InkLandscape', artwork.texture);
  const ready = Promise.all([
    artwork.ready.then(texture => {
      if (disposed || painting.source === texture.source) return;
      // The 768px placeholder may have been drawn already. WebGL2 storage
      // cannot be resized. Release it while Three can still see its old Source.
      painting.dispose();
      painting.source = texture.source;
      painting.needsUpdate = true;
    }),
    ink.portraitReady.then(() => { if (!disposed) portrait.needsUpdate = true; }),
  ]).then(() => {});
  const highlighted = [['about','InkPortrait'], ['projects','InkChart']].map(([id,name]) => {
    const material = fields.get(name)!;
    material.emissive.set('#c49351'); material.emissiveIntensity = 0;
    return {id, material};
  });
  for (const name of ['SconceWest','SconceEast']) {
    const light = new THREE.PointLight('#ffe0b8', .68, 3.7, 2);
    light.position.set(0,0,.297);
    fixture(name).add(light);
    restore.push(() => light.removeFromParent());
  }
  const lights: ((time: number, dt: number) => void)[] = [];
  for (const name of ['PoolLampWest','PoolLampEast','PoolLampNW','PoolLampNE']) {
    const lamp = fixture(name), p = anchor(lamp);
    colliders.push({x:p.x, z:p.z, halfX:.248, halfZ:.248});
    if (name !== 'PoolLampWest' && name !== 'PoolLampEast') continue;
    const side = Math.sign(p.x), shade = fields.get(name + 'Paper')!;
    const bulb = new THREE.PointLight('#ffd294', 2.1, 3.5, 2);
    bulb.position.y = .69;
    lamp.add(bulb);
    restore.push(() => bulb.removeFromParent());
    let lit = true, amount = 1;
    interactions.push({id:side<0?'lantern':'east-lantern', kind:'lantern', label:'拨一盏灯',
      labelEn:'Switch the lantern', radius:2.05, position:lamp.localToWorld(v(0,.69,0)),
      approach:v(side*POOL_LAMP.approachX,p.y,POOL_LAMP.approachZ), meshes:[lamp], activate:()=>{ lit = !lit; }});
    lights.push((time,dt) => {
      amount = THREE.MathUtils.damp(amount,lit?1:0,9,dt);
      const flame = 1+.014*Math.sin(time*4.2+side)+.008*Math.sin(time*9.1);
      shade.emissiveIntensity = .025+.76*amount*flame;
      bulb.intensity = 2.1*amount*flame;
    });
  }
  return {
    ready,
    update(time: number, dt: number, selectedId: string | null) {
      if (selectedId !== 'books') bookOpen = false;
      const distance = bookOpen ? .10 : selectedId === 'books' ? .035 : 0;
      volume.position.z = THREE.MathUtils.damp(volume.position.z,baseZ+distance,7,dt);
      impulse = Math.max(0,impulse-dt);
      angle += dt*(.04+(selectedId==='projects'?.12:0)+impulse*.5);
      middle.rotation.y = middleYaw+angle;
      inner.rotation.z = innerRoll+angle*.62;
      outer.rotation.y = Math.sin(time*.12)*.035;
      for (const light of lights) light(time,dt);
      for (const {id,material} of highlighted) {
        material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity,id===selectedId?.07:0,7,dt);
      }
    },
    dispose() { disposed = true; for (const release of restore) release(); },
  };
}
