import * as THREE from 'three';

/** The atlas looks down from the clouds across the entire playable terrace. A
 * single, lazily drawn orthographic depth pass follows the deployed GLBs, the
 * fallback joinery, a curved roof, or a leaf without a second collision model. */
export const cloudMap = /* glsl */ `
  uniform sampler2D fromCloud;
  float aboveCourt(vec3 q) {
    vec2 st=vec2(q.x,10.-q.z)/68.+.5;
    if (any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.)))) return 1.;
    return q.y-(17.-35.*texture2D(fromCloud,st).x);
  }
`;

export function cloudAtlas(renderer:THREE.WebGLRenderer, scene:THREE.Scene, paintedSky:THREE.Group, coarse:boolean) {
  let target:THREE.WebGLRenderTarget | undefined;
  const fromCloud={value:null as THREE.DepthTexture|null};
  const ice={value:0}, wet={value:0};
  function measure() {
    if(target) return;
    const width=coarse?768:1536;
    target=new THREE.WebGLRenderTarget(width,width,{
      depthTexture:new THREE.DepthTexture(width,width,THREE.UnsignedIntType),
      minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
    });
    const depth=new THREE.MeshDepthMaterial({side:THREE.DoubleSide,colorWrite:false});
    const camera=new THREE.OrthographicCamera(-34,34,34,-34,1,36);
    camera.position.set(0,18,10);camera.up.set(0,0,-1);camera.lookAt(0,0,10);
    const hidden:THREE.Object3D[]=[];
    const active=renderer.getRenderTarget(), override=scene.overrideMaterial;
    const shadows=renderer.shadowMap.enabled, sky=paintedSky.visible;
    try {
      paintedSky.visible=false;
      scene.traverseVisible(object=>{
        if (object instanceof THREE.Sprite || object instanceof THREE.Points || object instanceof THREE.Line ||
          (object instanceof THREE.Mesh && (object.userData.weather || object.material?.depthWrite===false))) {
          hidden.push(object); object.visible=false;
        }
      });
      renderer.shadowMap.enabled=false;scene.overrideMaterial=depth;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      fromCloud.value=target.depthTexture;
    } finally {
      renderer.setRenderTarget(active);renderer.shadowMap.enabled=shadows;
      scene.overrideMaterial=override; paintedSky.visible=sky;
      for(const object of hidden) object.visible=true;
      depth.dispose();
    }
  }
  // Pigment settles in open places only. Do not alter paper, inscriptions,
  // photographs, lit silk or physically moving water. Share program variants.
  const touched=new Set<THREE.MeshStandardMaterial>();
  scene.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    const material=o.material;
    if (!(material instanceof THREE.MeshStandardMaterial) || touched.has(material) || material.transparent ||
      !material.depthWrite || /paper|silk|painting|print|album|reflecting pool|flowing|pond|pool water|photograph|inscription|score|canvas/i.test(material.name)) return;
    touched.add(material);
    const lotus=Boolean(o.parent?.userData.pondPlant);
    const original=material.onBeforeCompile, key=material.customProgramCacheKey();
    material.onBeforeCompile=(shader,renderer)=>{
      original.call(material,shader,renderer);
      Object.assign(shader.uniforms,{fromCloud,ice,wet});
      shader.vertexShader='varying vec3 fallPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',/* glsl */ `
        #include <project_vertex>
        vec4 fallLocal=vec4(transformed,1.);
        #ifdef USE_BATCHING
          fallLocal=batchingMatrix*fallLocal;
        #endif
        #ifdef USE_INSTANCING
          fallLocal=instanceMatrix*fallLocal;
        #endif
        fallPoint=(modelMatrix*fallLocal).xyz;
      `);
      shader.fragmentShader=cloudMap+'varying vec3 fallPoint; uniform float ice,wet;\n'+
        shader.fragmentShader.replace('#include <lights_physical_fragment>',/* glsl */ `
        if(wet+ice>.001) {
          float upwards=inverseTransformDirection(normal,viewMatrix).y;
          float skyWater=smoothstep(-.11,-.026,aboveCourt(fallPoint));
          // Preserve the carved grain. A steep fascia stays ink-dark while a
          // ridge or a narrow worn edge catches a line of white.
          float slope=clamp(upwards,0.,1.);
          float glaze=wet*skyWater*(.24+.76*slope);
          vec2 vein=fallPoint.xz;
          float ledge=sin(vein.x*4.7+vein.y*6.2)+sin(vein.y*10.4+sin(vein.x*7.2));
          float flurry=ice*skyWater*smoothstep(.28,.74,upwards+.055*ledge);
          float tracked=smoothstep(.58,.95,upwards)*(1.-smoothstep(.48,.72,fallPoint.y));
          float grain=clamp(dot(diffuseColor.rgb,vec3(.24,.68,.08))+.24*roughnessFactor,.0,1.);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.62,.70),glaze);
          roughnessFactor=mix(roughnessFactor,.21+.035*ledge,.67*glaze);
          vec3 powder=vec3(.70,.805,.87)*(.79+.30*grain+.035*ledge);
          float settle=flurry*(.98-.34*tracked);
          ${lotus?`
            float veinTone=dot(diffuseColor.rgb,vec3(.24,.67,.09));
            diffuseColor.rgb=mix(diffuseColor.rgb,(.079+veinTone*1.31)*vec3(.9,.54,.25),ice*.99);
            settle*=.39;
          `:''}
          diffuseColor.rgb=mix(diffuseColor.rgb,powder,settle);
          roughnessFactor=mix(roughnessFactor,.84,settle);metalnessFactor*=1.-settle;
        }
        #include <lights_physical_fragment>
      `);
    };
    material.customProgramCacheKey=()=>key+'-lit-precipitation-'+lotus;
  });
  return {fromCloud,ice,wet,measure,dispose(){target?.dispose();fromCloud.value=null;touched.clear();}};
}
