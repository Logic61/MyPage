import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as wave from '../src/scripts/mountain-world/instrument-wave.ts';
import { analyse, heightAt, originalRidge, recall, trace, TAU, SAMPLES, MAX_HARMONICS } from '../src/scripts/mountain-world/instrument-wave.ts';

test('the drawn trace and the speaker share phase, amplitude and harmonics but not DC', () => {
  const ridge = Float32Array.from({ length: SAMPLES }, (_, j) => {
    const x = TAU * j / SAMPLES;
    return .2 + .4 * Math.cos(3 * x) - .3 * Math.sin(7 * x);
  });
  const fit = analyse(ridge, 7);
  assert.equal(fit.cosine[0], 0);
  assert.equal(fit.sine[0], 0);
  assert.ok(Math.abs(fit.mean - .2) < 1e-6);
  assert.ok(Math.abs(fit.cosine[3] - .4) < 1e-6);
  assert.ok(Math.abs(fit.sine[7] + .3) < 1e-6);
  ridge.forEach((v, j) => assert.ok(Math.abs(heightAt(fit, TAU * j / SAMPLES) - v) < 1e-6));
});

test('adding harmonics reduces squared error and the pen can be dragged backwards', () => {
  const ridge = originalRidge();
  ridge[80] = -.5;
  trace(ridge, 80, 10, .5);
  assert.equal(ridge[10], .5);
  assert.equal(ridge[45], 0);
  assert.equal(ridge[80], -.5);
  let previous = Infinity;
  for (let terms = 1; terms <= MAX_HARMONICS; terms++) {
    const fit = analyse(ridge, terms);
    const error = ridge.reduce((sum, value, j) => sum + (value - heightAt(fit, TAU * j / SAMPLES)) ** 2, 0);
    assert.ok(error <= previous + 1e-8);
    previous = error;
  }
});

test('a returning visitor sees their own ridge and a malformed local sketch is ignored', () => {
  const ridge = originalRidge();
  const saved = terms => JSON.stringify({ ridge: Array.from(ridge), terms });
  assert.deepEqual(recall(saved(17)), { ridge, terms: 17 });
  for (const data of [null, '{', '{}', saved(0), saved(1.5), saved(MAX_HARMONICS + 1)])
    assert.equal(recall(data), undefined);
  ridge[5] = 2;
  assert.equal(recall(saved(10)), undefined);
});

test('the crank clears the table and the approach ray always lands on the paper', () => {
  // Only the 2D ink and surface maps need a stub. Use production triangle geometry.
  const source = fs.readFileSync(new URL('../src/scripts/mountain-world/instrument-model.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS }
  }).outputText;
  const ink = new Proxy({}, { get: () => () => ink });
  const imports = {
    three: THREE,
    'three/addons/utils/BufferGeometryUtils.js': { mergeGeometries },
    'three/addons/geometries/RoundedBoxGeometry.js': { RoundedBoxGeometry },
    './materials': { createSurfaceLibrary: () => ({ material: () => new THREE.MeshStandardMaterial(), dispose() {} }) },
    './instrument-wave': wave,
  };
  const exports = {};
  vm.runInNewContext(code, {
    exports, require: id => imports[id],
    document: { createElement: () => ({ getContext: () => ink }) },
  });
  const model = exports.makeRidgeInstrument(), ridge = originalRidge(), fit = analyse(ridge, 4);
  model.draw(ridge, fit);
  const bounds = new THREE.Box3();
  const eye = new THREE.Vector3(0, 1.19, 1.46), aim = new THREE.Vector3(.134, .26, 0);
  const ray = new THREE.Raycaster(eye, aim.sub(eye).normalize());
  for (let j = 0; j < 32; j++) {
    model.pose(fit, TAU * j / 32);
    bounds.expandByObject(model.root, true);
    const hits = ray.intersectObject(model.root);
    assert.ok(hits.some(hit => hit.object.material.map?.isCanvasTexture));
  }
  assert.ok(Math.abs(bounds.min.y) < 1e-6);
  assert.ok(new THREE.Box3(new THREE.Vector3(-.39, -1e-6, -.21), new THREE.Vector3(.39, .5, .21)).containsBox(bounds));
  model.dispose();
});
