import * as THREE from 'three';

/** Island crags and bridge foundations both vanish beneath the lower cloud bank. */
export function fadeStoneIntoClouds(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vCloudStone;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvCloudStone=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader='varying vec3 vCloudStone;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`#include <fog_fragment>
      float depth=-vCloudStone.y+1.4*sin(vCloudStone.x*.51)+.8*cos(vCloudStone.z*.76);
      #ifdef USE_FOG
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.92*smoothstep(3.6,17.5,depth));
      #endif
      float coverage=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(smoothstep(13.,23.,depth)>coverage) discard;`);
  };
  material.customProgramCacheKey=()=>'stone-below-clouds';
}

/** Wind and cloud depth are measured in world metres, including for quantized GLB vertices. */
export function prepareGarden(model: THREE.Group, clock: {value:number}) {
  // The exported west pine is at (-13.96,4.22). Move the two authored
  // assemblies together to the soil shoulder beside the new turning bay.
  for (const part of ['bark','sprays']) {
    const tree=model.getObjectByName('Garden_pine_02_'+part);
    if(tree) { tree.position.set(-.5,0,-.46); tree.updateMatrix(); }
  }
  model.updateWorldMatrix(true,true);
  const configured=new Set<THREE.Material>();
  model.traverse(node=>{
    if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
    const material=node.material, pine=material.name==='Garden pine needle sprays';
    const leaves=material.name==='Garden bamboo and understory';
    const granite=material.name==='Weathered granite and foliated stone';
    if (pine || leaves) node.userData.ignoreInteractionRay=node.userData.ignoreAmbientOcclusion=true;
    if (node.name.startsWith('Garden_cliff') || node.parent?.name.startsWith('Garden_cliff')) node.castShadow=false;
    if (configured.has(material)) return;
    configured.add(material);
    if (material.map) material.map.anisotropy=4;
    if (pine || leaves) {
      if (pine) {
        material.alphaTest=.27; material.transparent=false; material.depthWrite=true;
        material.alphaToCoverage=true;
      }
      material.onBeforeCompile=shader=>{
        shader.uniforms.gardenClock=clock;
        shader.vertexShader='uniform float gardenClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          vec3 garden=(modelMatrix*vec4(transformed,1.)).xyz;
          float weight=${pine?'smoothstep(.0,.94,uv.x)':'smoothstep(.30,4.9,garden.y)'};
          float gust=sin(gardenClock*1.19+garden.z*.78)+.33*sin(gardenClock*2.01-garden.x*.67);
          vec3 shift=vec3(.067,.009,-.033)*gust*weight;
          transformed+=inverse(mat3(modelMatrix))*shift;`);
      };
      material.customProgramCacheKey=()=>pine?'pine-spray-wind':'grove-wind';
    }
    if (granite) fadeStoneIntoClouds(material);
  });
}
