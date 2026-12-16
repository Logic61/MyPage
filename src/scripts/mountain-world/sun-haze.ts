import * as THREE from 'three';
import type { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Integrate shafts in the existing output pass, before exposure and tonemapping.
 * The opaque depth ends a ray at the desk, the window frame or the ridge.
 * A stationary pixel jitter avoids temporal crawling when motion is reduced.
 */
export function addSunHaze(output: OutputPass, camera: THREE.PerspectiveCamera, sun: THREE.DirectionalLight) {
  const u = {
    courtDepth: { value: null as THREE.Texture | null },
    sunMap: { value: null as THREE.Texture | null },
    fromClip: { value: camera.projectionMatrixInverse },
    eyeMatrix: { value: camera.matrixWorld },
    toSun: { value: sun.shadow.matrix },
    sunDir: { value: sun.position.clone().sub(sun.target.position).normalize() },
    beamColour: { value: sun.color.clone() },
    scatter: { value: 0 },
  };
  Object.assign(output.material.uniforms, u);
  output.material.fragmentShader = output.material.fragmentShader
    .replace(
      'void main() {',
      /* glsl */ `
    uniform sampler2D courtDepth, sunMap;
    uniform mat4 fromClip, eyeMatrix, toSun;
    uniform vec3 sunDir, beamColour;
    uniform float scatter;
    vec3 lightInAir(vec3 linearRGB) {
      if(scatter<.5) return linearRGB;
      float depth=texture2D(courtDepth,vUv).x;
      vec4 view=fromClip*vec4(vUv*2.-1.,depth*2.-1.,1.);
      vec3 ray=mat3(eyeMatrix)*(view.xyz/view.w);
      float travel=min(length(ray),31.);
      ray=normalize(ray);
      vec3 p=(toSun*eyeMatrix[3]).xyz;
      vec3 stepLight=mat3(toSun)*ray*(travel/16.);
      float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      p+=stepLight*jitter;
      float visible=0.;
      for(int i=0;i<16;++i){
        vec4 packedLight=texture2D(sunMap,p.xy);
        // Three PCFSoftShadowMap stores RGBA depth, most significant byte first.
        float litDepth=dot(packedLight,vec4(.99609375,.00389099121,.00001519918,.0000000596));
        visible+=step(p.z-.0001,litDepth);
        p+=stepLight;
      }
      float mu=max(0.,dot(ray,sunDir));
      float air=travel*(.00175+.004*pow(mu,4.));
      float daylight=smoothstep(.10,.46,beamColour.r);
      float glare=daylight*(.21*pow(mu,16.)+2.8*pow(mu,550.))*smoothstep(17.,31.,travel);
      vec3 beam=beamColour*(air+glare)*visible/16.;
      return linearRGB*exp(-.0022*travel)+beam;
    }
    void main() {
  `,
    )
    .replace(
      'gl_FragColor = texture2D( tDiffuse, vUv );',
      `
    gl_FragColor = texture2D( tDiffuse, vUv );
    gl_FragColor.rgb=lightInAir(gl_FragColor.rgb);
  `,
    );
  return (depth: THREE.Texture | null, detailed: boolean) => {
    u.sunDir.value.subVectors(sun.position, sun.target.position).normalize();
    u.beamColour.value.copy(sun.color).multiplyScalar(sun.intensity / 4.65);
    u.courtDepth.value = depth;
    u.sunMap.value = sun.shadow.map?.texture ?? null;
    u.scatter.value = detailed && depth && u.sunMap.value ? 1 : 0;
  };
}
