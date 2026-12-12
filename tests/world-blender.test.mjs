import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { prepareCourtyardModels } from '../src/scripts/mountain-world/blender-assets.ts';
import { requestModelFiles } from '../src/scripts/mountain-world/model-downloads.ts';
import { waterStudyGeometry } from '../src/scripts/mountain-world/environment-geometry.ts';

// Decode the shipped geometry, including its quantization transforms, using the production loader.
// Node supplies Blob URLs. Only the browser's final image decoding step is stubbed.
test('Blender delivery preserves the visitor-scale pivots and releases each owned model', async t => {
  const fetchBlob = globalThis.fetch;
  const folder = new URL('../public/world/blender/', import.meta.url);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).startsWith('/MyPage/world/blender/'))
      return new Response(await readFile(new URL(String(url).split('/').pop(), folder)));
    return fetchBlob(url, options);
  });
  const bitmaps = [];
  globalThis.self = globalThis;
  globalThis.ImageBitmap = class {
    width = 1; height = 1; closed = false;
    close() { this.closed = true; }
  };
  globalThis.createImageBitmap = async blob => {
    assert.ok(blob.size > 0);
    const image = new ImageBitmap();
    bitmaps.push(image);
    return image;
  };
  const loaded = prepareCourtyardModels(requestModelFiles('/MyPage'));
  try {
    await loaded.ready;
    loaded.finishLoading();
    const { hall, settle, tea, go, architecture, interiors, garden, lotus, fabric, birds } = loaded.parts;
    assert.deepEqual(Object.keys(loaded.parts).sort(),
      ['architecture','birds','fabric','garden','go','hall','interiors','lotus','settle','tea']);
    for (const [name, source] of Object.entries(loaded.parts)) {
      assert.equal(source.userData.authoredDomain, name);
      const bounds = new THREE.Box3().setFromObject(source, true);
      assert.ok(!bounds.isEmpty() && bounds.min.toArray().every(Number.isFinite) && bounds.max.toArray().every(Number.isFinite));
    }
    assert.ok(lotus.getObjectByName('Lotus_Blossom') && lotus.getObjectByName('Lotus_Stem'));
    assert.ok(birds.getObjectByName('SwiftLeft') && birds.getObjectByName('SwiftRight'));
    assert.ok(garden.getObjectByName('Garden_pine_04_sprays'));
    assert.ok(interiors.getObjectByName('PoolLampNE'));
    assert.ok(new THREE.Box3().setFromObject(architecture, true).max.z > 20);
    const pool = waterStudyGeometry(fabric, 'PondMirror'), fall = waterStudyGeometry(fabric, 'SpringVeils');
    assert.ok(pool && fall);
    assert.ok(Math.abs(pool.boundingBox.min.y - .257) < .001 && Math.abs(pool.boundingBox.max.z - 6.87) < .003);
    assert.ok(fall.boundingBox.min.y < -15 && fall.boundingBox.max.y > .3);
    const lane = fall.getAttribute('channelU'), flow = fall.getAttribute('uv');
    assert.ok(lane.count === flow.count && Array.from({length:lane.count}, (_,i)=>lane.getX(i)).some(x=>x>.9));
    assert.ok(Array.from({length:flow.count}, (_,i)=>flow.getY(i)).some(t=>t<-.8));
    pool.dispose(); fall.dispose();
    const courses = [];
    fabric.traverse(node => { if (node.name.startsWith('Course_')) courses.push(node.name); });
    assert.ok(courses.length >= 60 && new Set(courses).size === courses.length);
    const roof = new THREE.Box3().setFromObject(hall, true);
    assert.ok(roof.min.x < -10 && roof.max.x > 10 && roof.max.y > 10 && roof.max.z < 2,
      'The roofs stand over the hall and both side rooms in courtyard coordinates');
    for (const [group, width, height] of [[settle, 2.34, 1.173], [tea, .468, .667], [go, 1.418, .750]]) {
      const bounds = new THREE.Box3().setFromObject(group, true);
      assert.ok(Math.abs(bounds.min.y) < .012 && Math.abs(bounds.max.y-height) < .016);
      assert.ok(Math.abs(bounds.max.x-bounds.min.x-width) < .022);
    }
    const scene = new THREE.Scene();
    scene.add(...Object.values(loaded.parts));
    assert.ok(bitmaps.length > 0);
    loaded.dispose();
    assert.equal(scene.children.length, 0);
    assert.ok(bitmaps.every(image => image.closed));
  } finally {
    loaded.dispose();
    delete globalThis.self;
    delete globalThis.ImageBitmap;
    delete globalThis.createImageBitmap;
  }
});
