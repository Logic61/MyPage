import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { NORTH_HALL_SETBACK, WING } from './hall-terrace';
import { createCourtClock, lightAt, lunarPhase } from './celestial-cycle';
import type { LandscapeBackdrop } from './landscape-backdrop';
import type { Air } from './weather-cycle';

/** Shared with the offline geometry review; no renderer is needed to create the lights. */
export function createStudyLighting(scene: THREE.Scene, coarse = false) {
  RectAreaLightUniformsLib.init();
  const lights: THREE.Light[] = [];
  const sky = new THREE.HemisphereLight(0xc8deff, 0xb0967d, .69);
  scene.add(sky); lights.push(sky);

  const sun = new THREE.DirectionalLight(0xffdfac, 4.65);
  sun.name = 'Sun and moon over the open courtyard';
  sun.position.set(-41, 28.5, 27);
  sun.target.position.set(1, 0, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1536 : 4096, coarse ? 1536 : 4096);
  // A 66 m sweep holds both the western pavilion and the entrance island at every azimuth.
  Object.assign(sun.shadow.camera, { left: -39.5, right: 39.5, top: 34, bottom: -34, near: 1, far: 100 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.000065;
  sun.shadow.normalBias = 0.018;
  scene.add(sun, sun.target); lights.push(sun);

  const doorway = new THREE.RectAreaLight(0xe4edf0, 1.65, 9.2, 2.4);
  doorway.name = 'Broad courtyard sky over the north study';
  doorway.position.set(0, 3.3, -5.3 - NORTH_HALL_SETBACK); doorway.lookAt(0, 1.5, -9.6 - NORTH_HALL_SETBACK);
  scene.add(doorway); lights.push(doorway);

  const shelfBounce = new THREE.RectAreaLight(0xf4e8d4, 1.8, 3.8, 2.2);
  shelfBounce.name = 'Open-court sky in the library wing';
  shelfBounce.position.set(-WING.inner+.25, 2.76, -1.38); shelfBounce.lookAt(-WING.outer+.55, 1.45, -1.82);
  scene.add(shelfBounce); lights.push(shelfBounce);

  const sideSky = new THREE.RectAreaLight(0xe4edf0, 1.6, 3.8, 2.2);
  sideSky.name = 'Open-court sky in the instrument wing';
  sideSky.position.set(WING.inner-.25, 2.7, -2.30); sideSky.lookAt(WING.outer-.20, 1.4, -2.30);
  scene.add(sideSky); lights.push(sideSky);

  // A broad, quiet wash gives the silk painting and its timber rim a readable
  // silhouette. The picture remains a reflective surface, not a glowing portal.
  const paintingWash = new THREE.RectAreaLight(0xfff2d8, 1.7, 3.5, 2.1);
  paintingWash.name = 'Soft reflected light over the circular silk painting';
  paintingWash.position.set(-0.4, 3.45, -7.8 - NORTH_HALL_SETBACK); paintingWash.lookAt(-0.5, 2.45, -9.4 - NORTH_HALL_SETBACK);
  scene.add(paintingWash); lights.push(paintingWash);

  const clock = createCourtClock();
  const previousDirection = new THREE.Vector3();
  const direction = new THREE.Vector3(), moon = new THREE.Vector3();
  const shade = new THREE.Color();
  const dawnFog = new THREE.Color(0xf1c8b0), duskFog = new THREE.Color(0xefad92), moonFog = new THREE.Color(0x335076);
  const wisps = new Map<THREE.SpriteMaterial, THREE.Color>();
  const lamps = new Map<THREE.MeshStandardMaterial, number>();
  const waterTints = new Set<THREE.Color>();
  scene.traverse(node => {
    if (node instanceof THREE.Sprite && /^(High cliff wisp|Low valley mist|Mist on the granite shoulder)$/.test(node.name)) {
      wisps.set(node.material, node.material.color.clone());
    }
    if (!(node instanceof THREE.Mesh)) return;
    if (node.material instanceof THREE.ShaderMaterial && node.material.uniforms.waterLight) {
      waterTints.add(node.material.uniforms.waterLight.value);
    }
    if (!(node.material instanceof THREE.MeshStandardMaterial)) return;
    const m = node.material;
    if (m.name === 'Tea-coloured mulberry paper' || m.name === 'Amber lantern silk' || m.name === 'Lit mulberry lantern paper' || m.userData.bridgeSilk) {
      lamps.set(m, m.emissiveIntensity);
    }
  });
  const fills = ([
    [doorway, .78, 0xffbe7e], [shelfBounce, 1.1, 0xffbd78],
    [sideSky, .86, 0xffc187], [paintingWash, 1.25, 0xffc07b],
  ] as const).map(([fill, brightness, colour]) => ({
    fill, day: fill.color.clone(), intensity: fill.intensity, brightness, colour: new THREE.Color(colour),
  }));
  let hour = NaN, night = 0, phase = 0, sample = -Infinity;
  const pearl=new THREE.Color(0xc4cfda), cloudNight=new THREE.Color(0x415370), cloudLight=new THREE.Color(0xe7f0fa);
  let lastWash=-1, lastFog=-1;
  function update(delta: number, backdrop: LandscapeBackdrop, reduced = false, weather?:Air) {
    const date = new Date();
    const next = clock.advance(delta, reduced, date);
    // Refresh the phase even if the tab was left on a fixed night for days.
    const minute = Math.floor(date.getTime() / 60000);
    const wash=weather?.overcast??0, veil=weather?.fog??0;
    if (hour === next && sample === minute && lastWash===wash && lastFog===veil) return;
    lastWash=wash;lastFog=veil;
    if (sample !== minute) { phase = lunarPhase(date); sample = minute; }
    const state = lightAt(next);
    hour = state.hour;
    night = state.night;
    const { dawn, dusk, azimuth, altitude, moonAzimuth, moonAltitude } = state;
    const twilight = dawn + dusk;
    const lightFraction = .5 - .5 * Math.cos(phase * Math.PI * 2);
    const mix = THREE.MathUtils.lerp;
    const moonKey = THREE.MathUtils.smoothstep(night, .55, .97);
    const angle = mix(azimuth, moonAzimuth, moonKey);
    const elevation = mix(altitude, moonAltitude, moonKey);
    direction.set(Math.cos(angle), Math.tan(elevation), Math.sin(angle)).normalize();
    moon.set(Math.cos(moonAzimuth), Math.tan(moonAltitude), Math.sin(moonAzimuth)).normalize();
    // Keep shadows cached during a visit. Repaint when the edge moves by ~1 texel at a three-metre throw.
    if (previousDirection.distanceToSquared(direction) > .000017 || delta === 0) {
      previousDirection.copy(direction);
      sun.position.copy(sun.target.position).addScaledVector(direction, 55);
      sun.shadow.needsUpdate = true;
    }
    sun.color.setHex(0xffe4b9).lerp(shade.setHex(0xffb879), dawn).lerp(shade.setHex(0xff9152), dusk)
      .lerp(shade.setHex(0x9ccaff), moonKey);
    sun.color.lerp(cloudLight,wash*(.65-.48*night));
    sun.intensity = mix(4.1 - twilight * 1.1, .71 + .59 * lightFraction, night)*(1-.79*wash);
    sky.color.setHex(0xc3ddff).lerp(shade.setHex(0xebcbce), twilight * .72).lerp(shade.setHex(0x9bbce9), night);
    sky.groundColor.setHex(0xb0967d).lerp(shade.setHex(0xa56d48), twilight).lerp(shade.setHex(0x907987), night);
    sky.color.lerp(cloudLight,.4*wash*(1-night));
    sky.intensity = mix(.66 - .12 * twilight, .44, night)+wash*mix(.51,.09,night);
    scene.environmentIntensity = mix(.38 - .09 * twilight, .104 + .042 * lightFraction, night);
    // Rotate the existing prefiltered environment rather than generating new PMREMs.
    scene.environmentRotation.y = Math.atan2(21, -42) - angle;
    for (const { fill, day, intensity, brightness, colour } of fills) {
      fill.color.copy(day).lerp(colour, Math.min(1, night + twilight * .33));
      fill.intensity = mix(intensity, brightness, night);
    }
    const mist = shade.setHex(0xbccdde).lerp(dawnFog, dawn).lerp(duskFog, dusk).lerp(moonFog, night);
    mist.lerp(pearl,wash*.87*(1-night)).lerp(cloudNight,wash*.88*night);
    scene.fog?.color.copy(mist);
    if (scene.background instanceof THREE.Color) scene.background.copy(mist);
    if (scene.fog instanceof THREE.FogExp2) scene.fog.density = .0051 + twilight * .003 + night * .0016+veil;
    for (const [wisp, initial] of wisps) wisp.color.copy(initial).lerp(mist, Math.min(1, twilight * .5 + night));
    for (const water of waterTints) water.setHex(0xffffff).lerp(mist, Math.min(1, twilight * .53 + night * .94));
    for (const [lamp, daylight] of lamps) {
      const glow = lamp.userData.bridgeSilk ? 2.75 : lamp.name === 'Tea-coloured mulberry paper' ? 1.68 : daylight * 1.75;
      lamp.emissiveIntensity = mix(daylight, glow, Math.min(1, night + twilight * .22));
    }
    backdrop.setLight(state, phase, moon, wash, veil);
  }

  return {
    sun, setHour: clock.setHour, update,
    get night() { return night; },
    get hour() { return hour; },
    dispose() { lights.forEach(light => { light.removeFromParent(); light.dispose(); }); sun.target.removeFromParent(); },
  };
}

/** A small, deterministic HDR sky supplies broad reflections without an external download. */
export function createSkyTexture(): THREE.DataTexture {
  const width = 256, height = 128;
  const data = new Float32Array(width * height * 4);
  const zenith = new THREE.Color(0x81b4eb), horizon = new THREE.Color(0xe1ecea), ground = new THREE.Color(0x8e9d88);
  const sunDirection = new THREE.Vector3(-42, 28.5, 21).normalize();
  const direction = new THREE.Vector3(), color = new THREE.Color();
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const theta = (y + 0.5) / height * Math.PI, phi = (x + 0.5) / width * Math.PI * 2;
    // Inverse of Three's equirectUv: v=0 is the nadir for an unflipped DataTexture.
    direction.set(-Math.sin(theta) * Math.cos(phi), -Math.cos(theta), -Math.sin(theta) * Math.sin(phi));
    if (direction.y > 0) color.copy(horizon).lerp(zenith, Math.pow(direction.y, 0.48));
    else color.copy(horizon).lerp(ground, Math.min(1, -direction.y * 3));
    color.multiplyScalar(direction.y > 0 ? 0.85 : 0.3);
    const glow = Math.pow(Math.max(0, direction.dot(sunDirection)), 260) * 11.0;
    const i = (y * width + x) * 4;
    data[i] = color.r + glow; data[i + 1] = color.g + glow * 0.82; data[i + 2] = color.b + glow * 0.6; data[i + 3] = 1;
  }
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
