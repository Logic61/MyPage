import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addSunHaze } from './sun-haze';
import { createPondMirror } from './pond-mirror';
import { createSkyTexture } from './lighting';
import { useLightingLoops } from './lighting-loops';

export type RenderQuality = 'detail' | 'smooth';

export function createStudyRenderer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, coarse: boolean, sun: THREE.DirectionalLight) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const sky = createSkyTexture();
  const environment = pmrem.fromEquirectangular(sky);
  sky.dispose(); pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.39;

  const mirror = createPondMirror(scene, camera);
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    samples: coarse ? 0 : Math.min(2, renderer.capabilities.maxSamples),
  });
  const composer = new EffectComposer(renderer, target);
  // Size the composer in physical pixels so DPR and viewport changes are atomic.
  composer.setPixelRatio(1);
  const beauty = new RenderPass(scene, camera);
  const ao = new GTAOPass(scene, camera, 512, 512);
  const resizeAO = ao.setSize.bind(ao);
  ao.setSize = (w, h) => resizeAO(Math.max(1, Math.floor(w * 0.65)), Math.max(1, Math.floor(h * 0.65)));
  ao.updateGtaoMaterial({ radius: 0.61, thickness: 0.85, distanceFallOff: 1, samples: 8, screenSpaceRadius: false });
  ao.updatePdMaterial({ lumaPhi: 8, depthPhi: 2, normalPhi: 4, radius: 4, rings: 2, samples: 8 });
  ao.blendIntensity = 1.02;
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.20, 0.46, 1.32);
  const output = new OutputPass();
  const haze = addSunHaze(output, camera, sun);
  composer.addPass(beauty); composer.addPass(ao); composer.addPass(bloom); composer.addPass(output);

  // The colour pass already draws the opaque courtyard, including alpha-tested pine
  // needles. Reconstruct normals from its resolved depth instead of drawing it twice.
  // Sky, mist and water already leave this depth untouched in their own materials.
  const renderAO = ao.render.bind(ao);
  ao.render = (r, write, read, delta, mask) => {
    if (ao.depthTexture !== read.depthTexture) ao.setGBuffer(read.depthTexture!);
    renderAO(r, write, read, delta, mask);
  };

  let quality: RenderQuality = coarse ? 'smooth' : 'detail';
  let width = 1, height = 1, dynamicScale = 1;
  let appliedWidth = 0, appliedHeight = 0, appliedRatio = 0;
  let postprocessing = true;
  let disposed=false;
  const originalClearColor = new THREE.Color();

  const tasks = (globalThis as typeof globalThis & { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  const breathe = () => tasks?.yield?.() ?? new Promise<void>(resolve => setTimeout(resolve, 0));

  // The stone reliefs and baked skylight belong to uniforms installed by
  // onBeforeCompile. Ordinary material.map scans miss all of them, as well
  // as any image that finishes decoding during the GPU link.
  async function prepareTextures(warmed: Set<THREE.Texture>) {
    if (disposed || !renderer.initTexture) return;
    const seen = new Set<THREE.Material>();
    const pending = new Set<THREE.Texture>();
    function include(input: unknown) {
      const map = input as THREE.Texture | undefined;
      if (map?.isTexture && !map.isRenderTargetTexture && !(map as THREE.VideoTexture).isVideoTexture &&
          map.version && map.image?.width && !warmed.has(map)) pending.add(map);
    }
    scene.traverseVisible(part => {
      const value = (part as THREE.Mesh).material;
      if (!value) return;
      for (const m of Array.isArray(value) ? value : [value]) {
        if (seen.has(m)) continue;
        seen.add(m);
        Object.values(m).forEach(include);
        const state = renderer.properties?.get(m) as { uniforms?: Record<string, THREE.IUniform> } | undefined;
        if (state?.uniforms) for (const uniform of Object.values(state.uniforms)) include(uniform?.value);
      }
    });
    let began = performance.now();
    for (const map of pending) {
      if (disposed) return;
      try {
        renderer.initTexture(map);
        warmed.add(map);
      } catch { /* An unsupported upload can still use the regular draw path. */ }
      if (performance.now() - began >= 14) {
        await breathe();
        began = performance.now();
      }
    }
  }

  // Test only the first outstanding link. Three's async compiler otherwise
  // polls the same program once per material in each concurrent section.
  // Pulling the uniforms now keeps its diagnostics intact without a GPU
  // round-trip halfway through the garden's first thousand draw calls.
  async function prepareUniforms() {
    const programs = renderer.info?.programs;
    if (disposed || !programs?.length) return;
    const gl = renderer.getContext();
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    let began = performance.now();
    for (const program of programs) {
      if (disposed) return;
      while (parallel && !gl.getProgramParameter(program.program, parallel.COMPLETION_STATUS_KHR)) {
        if (gl.isContextLost()) return;
        await new Promise<void>(resolve => setTimeout(resolve, 13));
        if (disposed) return;
        began = performance.now();
      }
      program.getUniforms();
      if (performance.now() - began >= 14) {
        await breathe();
        began = performance.now();
      }
    }
  }

  async function compileSections() {
    // Three traverses the whole source synchronously even for compileAsync.
    // Each section borrows drawables with their real geometry and transform.
    // The third argument supplies the complete, unchanged light rig. No
    // objects leave the scene or appear a second time in the light list.
    // OutputPass builds its defines at render time. Warm its tiny quad
    // off-screen, before any readback has to wait for the entire garden.
    if (output.render) {
      const proof = new THREE.WebGLRenderTarget(1, 1);
      const previous = renderer.getRenderTarget();
      try { output.render(renderer, proof, composer.readBuffer, 0, false); }
      finally { renderer.setRenderTarget(previous); proof.dispose(); }
    }
    const parts: THREE.Object3D[] = [];
    scene.traverse(object => {
      if ((object as THREE.Mesh).material) parts.push(object);
    });
    const section = new THREE.Group();
    const warmed = new Set<THREE.Texture>();
    for (let i = 0; i < parts.length; i += 50) {
      if (disposed) return;
      const end = Math.min(i + 50, parts.length);
      section.traverse = visit => {
        for (let j = i; j < end; j++) visit(parts[j]);
      };
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(composer.readBuffer);
        renderer.compile(section, camera, scene);
      } finally {
        renderer.setRenderTarget(previous);
      }
      if (parts.length > 50) await breathe();
    }
    await Promise.all([prepareUniforms(), prepareTextures(warmed)]);
    await prepareTextures(warmed);
  }

  function resize(w: number, h: number, printRatio?: number) {
    width = Math.max(1, w); height = Math.max(1, h);
    const cap = quality === 'detail' ? 1.5 : 1.1;
    const pixelBudget = quality === 'detail' ? 2_350_000 : 1_450_000;
    // Keep each drawing-buffer axis at least one pixel without defeating the budget at large viewports.
    const minimumRatio = (1 + Number.EPSILON) / Math.min(width, height);
    const ratio = Math.max(minimumRatio, printRatio ?? Math.min(window.devicePixelRatio || 1, cap, Math.sqrt(pixelBudget / (width * height))) * dynamicScale);
    ao.enabled = quality === 'detail';
    bloom.enabled = quality === 'detail';
    if (width === appliedWidth && height === appliedHeight && ratio === appliedRatio) return;
    camera.aspect = width / height; camera.updateProjectionMatrix();
    renderer.setDrawingBufferSize(width, height, ratio);
    composer.setSize(Math.max(1, Math.floor(width * ratio)), Math.max(1, Math.floor(height * ratio)));
    appliedWidth = width; appliedHeight = height; appliedRatio = ratio;
  }

  return {
    compile() {
      useLightingLoops(scene);
      // Three includes the target colour space and tone mapping in each program key.
      // Prepare the HDR beauty variants, including objects outside the initial view.
      const previousTarget = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(composer.readBuffer);
        const gl = renderer.getContext();
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          throw new Error('The HDR framebuffer is incomplete.');
        }
      } catch (error) {
        renderer.setRenderTarget(previousTarget);
        postprocessing = false;
        console.warn('Mountain study HDR unavailable; preparing the direct scene.', error);
        return renderer.compileAsync(scene, camera);
      }
      renderer.setRenderTarget(previousTarget);
      return compileSections();
    },
    render(delta: number) {
      if (!postprocessing) { renderer.render(scene, camera); return; }
      // Optional passes may throw before restoring their temporary scene state.
      const overrideMaterial = scene.overrideMaterial;
      const autoClear = renderer.autoClear, clearAlpha = renderer.getClearAlpha();
      renderer.getClearColor(originalClearColor);
      try {
        mirror?.update(renderer, delta, quality === 'detail');
        haze(composer.readBuffer.depthTexture, quality === 'detail');
        composer.render(delta);
      }
      catch (error) {
        // A missing optional framebuffer format must not make the reading paths disappear.
        console.warn('Mountain study post-processing unavailable; using the direct scene.', error);
        postprocessing = false;
        scene.overrideMaterial = overrideMaterial;
        renderer.autoClear = autoClear;
        renderer.setClearColor(originalClearColor, clearAlpha);
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }
    },
    resize,
    impression() {
      // Use a single still at a print resolution bounded by the existing
      // quality budget, without committing every walking frame to that cost.
      const pixels=quality==='detail'&&!coarse?2_300_000:1_430_000;
      const scale=Math.min(Math.sqrt(pixels/(width*height)),2130/Math.max(width,height));
      const target=document.createElement('canvas');
      const paper=target.getContext('2d',{alpha:false});
      if(!paper)throw Error('No camera film');
      try{
        resize(width,height,scale);
        this.render(0);
        target.width=renderer.domElement.width;target.height=renderer.domElement.height;
        paper.drawImage(renderer.domElement,0,0);
        return target;
      }finally{
        resize(width,height);this.render(0);
      }
    },
    setQuality(value: RenderQuality) { quality = value; dynamicScale = 1; resize(width, height); },
    easeResolution() {
      if (dynamicScale <= 0.7) return false;
      const previousPixels = composer.renderTarget1.width * composer.renderTarget1.height;
      dynamicScale = Math.max(0.7, dynamicScale - 0.12); resize(width, height);
      return composer.renderTarget1.width * composer.renderTarget1.height < previousPixels;
    },
    dispose() {
      disposed=true;
      mirror?.dispose(); scene.environment = null; environment.dispose();
      beauty.dispose(); ao.dispose(); bloom.dispose(); output.dispose(); composer.dispose();
    },
  };
}
