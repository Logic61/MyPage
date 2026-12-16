import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as THREE from 'three';
import * as terrace from '../src/scripts/mountain-world/hall-terrace.ts';
import * as cycle from '../src/scripts/mountain-world/celestial-cycle.ts';
import { illuminateSky } from '../src/scripts/mountain-world/sky-effects.ts';

test('lunar elongation follows USNO phase times in UTC, including a wrap at new moon', () => {
  // https://aa.usno.navy.mil/calculated/moon/phases?date=2026-12-01&format=p&nump=4
  for (const [iso, phase] of [
    ['2026-12-01T06:08Z', .75], ['2026-12-09T00:52Z', 0],
    ['2026-12-17T05:42Z', .25], ['2026-12-24T01:28Z', .5],
  ]) {
    const value = cycle.lunarPhase(new Date(iso));
    assert.ok(value >= 0 && value < 1);
    const distance = Math.abs(phase - value);
    assert.ok(Math.min(distance, 1 - distance) < .002, iso);
  }
});

test('the clock crosses midnight through darkness and reduced motion applies a time change at once', () => {
  const clock = cycle.createCourtClock(), midnight = new Date(2026, 11, 14, 0, 0, 0);
  clock.setHour(23);
  assert.equal(clock.advance(0, false, midnight), 23);
  clock.setHour(1);
  assert.equal(clock.advance(.75, false, midnight), 0);
  assert.equal(clock.advance(.75, false, midnight), 1);
  clock.setHour(12);
  assert.equal(clock.advance(.01, true, midnight), 12);
  clock.setHour(null);
  assert.equal(clock.advance(.01, true, midnight), 0);
  assert.equal(clock.advance(0, false, new Date(2026, 11, 14, 17, 54, 0)), 17.9);
  for (const [hour, property] of [[6.4, 'dawn'], [17.9, 'dusk'], [22, 'night']]) {
    assert.equal(cycle.lightAt(hour)[property], 1);
  }
});

test('the court, sunwheel, west pavilion and entrance remain within the moving shadow frustum', () => {
  const source = fs.readFileSync(new URL('../src/scripts/mountain-world/lighting.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const dependencies = {
    three: THREE, './hall-terrace': terrace, './celestial-cycle': cycle,
    'three/addons/lights/RectAreaLightUniformsLib.js': { RectAreaLightUniformsLib: { init() {} } },
  };
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: id => dependencies[id] });
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2();
  const lighting = exports.createStudyLighting(scene);
  const layers = Array.from({ length: 4 }, () => new THREE.MeshBasicMaterial());
  const texture = new THREE.Texture();
  const sky = illuminateSky(layers[0], layers[1], layers[2], [layers[3]], texture, 155);
  try {
    const { sun } = lighting;
    for (let step = 0; step < 288; step++) {
      const hour = step / 12;
      lighting.setHour(hour);
      lighting.update(.016, sky, true);
      scene.updateMatrixWorld(true);
      sun.shadow.updateMatrices(sun);
      assert.equal(sky.stars.visible, lighting.night > .27);
      for (const [x, z, radius, floor, eave] of [
        [-23, -8, 4, 2.2, 7.2], [26, 5, 3.06, .3, 5], [0, 34, 4, 0, 4], [0, -9, 8, .3, 10],
      ]) {
        for (let i = 0; i < 16; i++) for (const y of [floor, eave]) {
          const a = i * Math.PI / 8;
          const p = new THREE.Vector3(x + radius * Math.cos(a), y, z + radius * Math.sin(a));
          p.applyMatrix4(sun.shadow.matrix);
          assert.ok(Math.min(p.x, p.y, p.z) > 0 && Math.max(p.x, p.y, p.z) < 1, [hour, x, z, y].join('/'));
        }
      }
    }
    sun.shadow.needsUpdate = false;
    lighting.update(.05, sky, false);
    assert.equal(sun.shadow.needsUpdate, false, 'A stationary light reuses the cached shadow');
  } finally {
    lighting.dispose();
    sky.stars.geometry.dispose();
    sky.stars.material.dispose();
    texture.dispose();
    layers.forEach(layer => layer.dispose());
  }
});
