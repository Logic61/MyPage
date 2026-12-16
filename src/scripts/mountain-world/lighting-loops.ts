import * as THREE from 'three';

// The pinned Three release expands the full physical lighting model once
// per lamp and the rectangular LTC integral once per window. In the court
// this repeats ten blocks in each of dozens of material programs. The two
// loop bounds here are *the real light counts* passed as uniforms, keeping
// all six bulbs and four fills in their original order on WebGL 2.
function compact(source:string,points:boolean) {
  const loop=/#pragma unroll_loop_start\s+for \( int i = 0; i < (NUM_POINT_LIGHTS|NUM_RECT_AREA_LIGHTS); i \+\+ \) \{([\s\S]*?)#pragma unroll_loop_end/g;
  return source.replace(loop,(whole,bound:string,body:string)=>{
    const lamps=bound==='NUM_POINT_LIGHTS';
    // Sampler arrays must still be indexed by constant expressions. If a
    // future light casts a point shadow, preserve Three's unrolled loop.
    if(lamps&&!points)return whole;
    const count=lamps?'courtLamps':'courtWindows';
    const term=lamps
      ? body.replace('UNROLLED_LOOP_INDEX','0')
          .replace('RE_Direct( directLight','if (directLight.visible) RE_Direct( directLight')
      : body;
    return 'for (int i = 0; i < min('+bound+', '+count+'); ++i) {'+term;
  });
}

const source=THREE.ShaderChunk.lights_fragment_begin;
const regular=compact(source,true);
const shadowed=compact(source,false);
const token='#include <lights_fragment_begin>';
const installed=new WeakSet<THREE.Material>();

/** Apply last, after court-light, weather and the instruments. Never
 * override ShaderChunk globally or interfere with the shadow depth pass. */
export function useLightingLoops(scene:THREE.Object3D) {
  if(regular===source)return;
  scene.traverse(object=>{
    const value=(object as THREE.Mesh).material;
    if(!value)return;
    for(const material of Array.isArray(value)?value:[value]){
      if(!(material instanceof THREE.MeshStandardMaterial)||installed.has(material))continue;
      installed.add(material);
      const original=material.onBeforeCompile;
      const key=material.customProgramCacheKey();
      material.onBeforeCompile=function(shader,renderer){
        original.call(this,shader,renderer);
        if(!shader.fragmentShader.includes(token))return;
        const points=shader.numPointLights,areas=shader.numRectAreaLights;
        if(!Number.isInteger(points)||!Number.isInteger(areas))return;
        const chunk=shader.numPointLightShadows===0?regular:shadowed;
        if(chunk===source)return;
        shader.uniforms.courtLamps={value:points};
        shader.uniforms.courtWindows={value:areas};
        shader.fragmentShader='uniform int courtLamps, courtWindows;\n'+shader.fragmentShader.replace(token,chunk);
      };
      material.customProgramCacheKey=()=>key+'|court-loops';
    }
  });
}
