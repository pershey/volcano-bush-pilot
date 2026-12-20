// Terrain and sky in one style. Kalderra is painted from a single small palette: ochre heath, olive
// forest, black basalt, a teal sea and a straw sky, all flat shaded. The sky dome, the fog, the sun and
// the ground share the same hues, and the ash plume pulls every one of them toward umber as it grows,
// so the world reads as one picture at any hour. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

export const KALDERRA_PALETTE = {
  ground: {
    sea: '#2f6f73', beach: '#d9c79a', meadow: '#a9a35a', heath: '#b58f4e', forest: '#56693a', basalt: '#3b3a3c', scree: '#7d7468',
    ashcap: '#9a938a', lava: '#ff7a2e', river: '#3f8c8a', lake: '#3d8f96', fieldA: '#c9b458', fieldB: '#8f9a46', fieldC: '#b9793f',
  },
  water: { sea: '#2f6f73', lake: '#3d8f96', river: '#4a9c98' },
  roofs: { coral: '#d2654a', ochre: '#c99a3d', slate: '#5d6670' },
  walls: '#e9dfc8',
  runway: { asphalt: '#4a4d50', gravel: '#9b8f7c', grass: '#8fa04e', sand: '#d6c08a', basalt: '#2c2b2e', paint: '#f3ecd8' },
  ring: { next: '#ffd23f', later: '#ff8f3a', done: '#7bd88f' },
  hud: { ink: '#f4ead2', amber: '#ffc247', green: '#8fe3a0', red: '#ff5a48', teal: '#6fd6d0', panel: 'rgba(22, 26, 28, 0.78)' },
  hours: {
    dawn: { zenith: '#3f6f8c', horizon: '#f0c48a', sun: '#ffd9a0', sunDeg: [78, 9], light: 0.95 },
    day: { zenith: '#3b86a8', horizon: '#e9d7a8', sun: '#fff1cf', sunDeg: [150, 48], light: 1.1 },
    dusk: { zenith: '#39506e', horizon: '#ef9d62', sun: '#ffb070', sunDeg: [262, 7], light: 0.85 },
  },
};

/** The look of one sortie: the hour's colours pulled toward the plume stage's ash tint. */
export function styleForSortie(timeOfDay, plumeStage) {
  const hour = KALDERRA_PALETTE.hours[timeOfDay] ?? KALDERRA_PALETTE.hours.day;
  const ash = new THREE.Color(plumeStage?.skyTint ?? '#b9a48c');
  const weight = Math.min(0.7, (plumeStage?.ashDensity ?? 0.3) * 0.62);
  const zenith = new THREE.Color(hour.zenith).lerp(ash, weight * 0.8);
  const horizon = new THREE.Color(hour.horizon).lerp(ash, weight);
  const [azimuthDeg, elevationDeg] = hour.sunDeg;
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const sunDirection = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  return { zenith, horizon, sun: new THREE.Color(hour.sun).lerp(ash, weight * 0.5), sunDirection, light: hour.light * (1 - weight * 0.35), fogFarM: (plumeStage?.visibilityKm ?? 12) * 2600, ash, ashWeight: weight };
}

/** The sky as one dome: a gradient from horizon to zenith with the sun's glow painted in. */
export function buildSkyDome(style) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { zenith: { value: style.zenith }, horizon: { value: style.horizon }, sun: { value: style.sun }, sunDirection: { value: style.sunDirection } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 zenith; uniform vec3 horizon; uniform vec3 sun; uniform vec3 sunDirection; varying vec3 vDir;',
      'void main() {',
      '  float h = clamp(vDir.y, 0.0, 1.0);',
      '  vec3 sky = mix(horizon, zenith, pow(h, 0.55));',
      '  float glow = pow(max(dot(normalize(vDir), sunDirection), 0.0), 24.0);',
      '  float disc = smoothstep(0.9990, 0.9996, dot(normalize(vDir), sunDirection));',
      '  sky += sun * (glow * 0.45 + disc * 0.9);',
      '  if (vDir.y < 0.0) sky = mix(horizon, horizon * 0.72, clamp(-vDir.y * 4.0, 0.0, 1.0));',
      '  gl_FragColor = vec4(sky, 1.0);',
      '}',
    ].join('\n'),
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(52000, 32, 20), material);
  dome.name = 'kalderra-sky';
  dome.renderOrder = -10;
  return dome;
}

/** Sun, sky fill and fog for the scene, all taken from the same style as the dome. */
export function lightSceneInStyle(scene, style) {
  scene.fog = new THREE.Fog(style.horizon.clone(), 900, style.fogFarM);
  scene.background = style.horizon.clone();
  const sun = new THREE.DirectionalLight(style.sun, 1.9 * style.light);
  sun.position.copy(style.sunDirection).multiplyScalar(1000);
  sun.name = 'sun';
  const fill = new THREE.HemisphereLight(style.zenith, new THREE.Color(KALDERRA_PALETTE.ground.heath), 1.15 * style.light);
  fill.name = 'sky-fill';
  scene.add(sun, fill);
  return { sun, fill };
}

/** The ash plume over Mount Varn: a leaning column of flat-shaded puffs and the ring of falling ash. */
export function buildAshPlume(crater, style) {
  const group = new THREE.Group();
  group.name = 'ash-plume';
  const dark = style.ash.clone().multiplyScalar(0.42);
  const material = new THREE.MeshLambertMaterial({ color: dark, flatShading: true, transparent: true, opacity: 0.94, fog: false });
  const puffs = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), material);
    puff.userData = { t, seed: (i * 37) % 11 };
    puffs.push(puff);
    group.add(puff);
  }
  const fall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 40, 1, true),
    new THREE.MeshBasicMaterial({ color: style.ash.clone().multiplyScalar(0.6), transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false }),
  );
  fall.name = 'ash-fall-curtain';
  group.add(fall);
  const glow = new THREE.PointLight('#ff7a2e', 2.2, 2600, 1.2);
  glow.position.set(crater.x, crater.rimM - 120, crater.z);
  group.add(glow);
  group.userData = { puffs, fall, crater };
  return group;
}

/** Grow and lean the plume to match the ash clock: what closes the strips is what is drawn. */
export function shapeAshPlume(group, footprint, ceilingM, timeSec) {
  const { puffs, fall, crater } = group.userData;
  for (const puff of puffs) {
    const { t, seed } = puff.userData;
    const rise = crater.rimM + t * (ceilingM - crater.rimM + 900);
    const lean = t * t;
    const width = 260 + 1500 * Math.pow(t, 1.4) + footprint.radiusM * 0.16 * t;
    const wobble = Math.sin(timeSec * 0.12 + seed) * 60;
    puff.position.set(crater.x + (footprint.x - crater.x) * lean + Math.cos(seed * 1.7) * width * 0.35 + wobble, rise, crater.z + (footprint.z - crater.z) * lean + Math.sin(seed * 2.3) * width * 0.35);
    puff.scale.set(width, width * 0.62, width);
    puff.rotation.y = seed + timeSec * 0.01;
  }
  fall.position.set(footprint.x, ceilingM / 2, footprint.z);
  fall.scale.set(footprint.radiusM, ceilingM, footprint.radiusM);
}
