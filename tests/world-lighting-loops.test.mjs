import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { useLightingLoops } from '../src/scripts/mountain-world/lighting-loops.ts';

const token='#include <lights_fragment_begin>';
const chunk=THREE.ShaderChunk.lights_fragment_begin;
const lampLoop=/#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS/;
function shader(shadows=0){
  return {fragmentShader:token,uniforms:{},numPointLights:6,numRectAreaLights:4,numPointLightShadows:shadows};
}

test('the light loop change is local, idempotent and keeps existing material hooks',()=>{
  const room=new THREE.Scene();
  const timber=new THREE.MeshStandardMaterial(),moon=new THREE.MeshBasicMaterial(),plain=moon.onBeforeCompile;
  timber.onBeforeCompile=function(s){
    assert.equal(this,timber);
    s.fragmentShader='#undef RE_Direct_RectArea\n'+s.fragmentShader;
  };
  timber.customProgramCacheKey=()=>'finish';
  room.add(new THREE.Mesh(new THREE.BoxGeometry(),[timber,moon]),new THREE.Mesh(new THREE.BoxGeometry(),timber));
  useLightingLoops(room);
  useLightingLoops(room);
  assert.equal(moon.onBeforeCompile,plain);
  assert.equal(timber.customProgramCacheKey(),'finish|court-loops');
  const s=shader();
  timber.onBeforeCompile(s);
  assert.equal(s.uniforms.courtLamps.value,6);
  assert.equal(s.uniforms.courtWindows.value,4);
  assert.equal(s.fragmentShader.split('uniform int courtLamps').length,2);
  assert.match(s.fragmentShader,/#undef RE_Direct_RectArea/);
  assert.match(s.fragmentShader,/min\(NUM_POINT_LIGHTS, courtLamps\)/);
  assert.match(s.fragmentShader,/min\(NUM_RECT_AREA_LIGHTS, courtWindows\)/);
  assert.match(s.fragmentShader,/if \(directLight.visible\) RE_Direct/);
  assert.match(s.fragmentShader,/#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_DIR_LIGHTS/);
  assert.doesNotMatch(s.fragmentShader,lampLoop);
  assert.equal(THREE.ShaderChunk.lights_fragment_begin,chunk);
});

test('point shadow samplers stay unrolled and incomplete shaders use the Three default',()=>{
  const mat=new THREE.MeshPhysicalMaterial();
  useLightingLoops(new THREE.Mesh(new THREE.BoxGeometry(),mat));
  const s=shader(1);
  mat.onBeforeCompile(s);
  assert.match(s.fragmentShader,lampLoop);
  assert.match(s.fragmentShader,/min\(NUM_RECT_AREA_LIGHTS, courtWindows\)/);
  for(const untouched of [{...shader(),numRectAreaLights:undefined},{...shader(),fragmentShader:'void main() {}'}]){
    const original=structuredClone(untouched);
    mat.onBeforeCompile(untouched);
    assert.deepEqual(untouched,original);
  }
});
