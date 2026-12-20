// Terrain and sky in one style. Kalderra is painted from a single small palette: ochre heath, green
// meadow and forest, black basalt, a teal sea and a blue sky over a straw horizon, all flat shaded.
// The sky dome, the fog, the sun and the ground share the same hues, and the ash plume lends each of
// them a trace of its umber as it grows, so the world reads as one picture at any hour. Imports the
// vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

export const KALDERRA_PALETTE = {
  ground: {
    sea: '#23808c', beach: '#ecd9a2', meadow: '#9fbb4f', heath: '#cfa04a', forest: '#3f7340', basalt: '#3b3a3c', scree: '#6f6257',
    ashcap: '#b9b1a5', lava: '#ff7a2e', river: '#3c9aa0', lake: '#2f97a6', fieldA: '#e0c44e', fieldB: '#7fae45', fieldC: '#cf7a38',
  },
  water: { sea: '#23808c', lake: '#2f97a6', river: '#3c9aa0' },
  roofs: { coral: '#d2654a', ochre: '#c99a3d', slate: '#5d6670' },
  walls: '#e9dfc8',
  runway: { asphalt: '#5b5f63', gravel: '#9b8f7c', grass: '#8fa04e', sand: '#d6c08a', basalt: '#2c2b2e', paint: '#f3ecd8' },
  ring: { next: '#ffd23f', later: '#ff8f3a', done: '#7bd88f' },
  hud: { ink: '#f4ead2', amber: '#ffc247', green: '#8fe3a0', red: '#ff5a48', teal: '#6fd6d0', panel: 'rgba(22, 26, 28, 0.78)' },
  hours: {
    dawn: { zenith: '#4a86ad', horizon: '#f6d39c', sun: '#ffe2b4', sunDeg: [104, 24], light: 1.08 },
    day: { zenith: '#2f8fc4', horizon: '#f1e2b4', sun: '#fff1cf', sunDeg: [150, 48], light: 1.15 },
    dusk: { zenith: '#39506e', horizon: '#ef9d62', sun: '#ffb070', sunDeg: [262, 7], light: 0.85 },
  },
};

/**
 * The look of one sortie: the hour's colours with a trace of the plume stage's ash tint. The open sky
 * stays the hour's own blue and straw so the island reads clearly; the dark belongs to the plume
 * itself, which is drawn where the ash clock says it is.
 */
export function styleForSortie(timeOfDay, plumeStage) {
  const hour = KALDERRA_PALETTE.hours[timeOfDay] ?? KALDERRA_PALETTE.hours.day;
  const ash = new THREE.Color(plumeStage?.skyTint ?? '#b9a48c');
  const weight = Math.min(0.3, (plumeStage?.ashDensity ?? 0.3) * 0.3);
  const zenith = new THREE.Color(hour.zenith).lerp(ash, weight * 0.5);
  const horizon = new THREE.Color(hour.horizon).lerp(ash, weight * 0.6);
  const [azimuthDeg, elevationDeg] = hour.sunDeg;
  const az = (azimuthDeg * Math.PI) / 180;
  const el = (elevationDeg * Math.PI) / 180;
  const sunDirection = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  // Distance fades toward the sky's own blue, the way far hills do, not toward the ash.
  const haze = horizon.clone().lerp(zenith, 0.42);
  return { zenith, horizon, haze, sun: new THREE.Color(hour.sun).lerp(ash, weight * 0.4), sunDirection, light: hour.light * (1 - weight * 0.3), fogFarM: 16000 + (plumeStage?.visibilityKm ?? 12) * 1700, ash, ashWeight: weight };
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
      '  vec3 sky = mix(horizon, zenith, pow(h, 0.36));',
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
  scene.fog = new THREE.Fog(style.haze.clone(), 2600, style.fogFarM);
  scene.background = style.horizon.clone();
  const sun = new THREE.DirectionalLight(style.sun, 1.9 * style.light);
  sun.position.copy(style.sunDirection).multiplyScalar(1000);
  sun.name = 'sun';
  const fill = new THREE.HemisphereLight(style.zenith, new THREE.Color(KALDERRA_PALETTE.ground.heath), 1.15 * style.light);
  fill.name = 'sky-fill';
  scene.add(sun, fill);
  return { sun, fill };
}

// The plume is a column of billows that climbs out of the crater and a cap of billows that spreads
// under the ceiling: the shape of an eruption cloud from any strip on the island.
const PLUME_COLUMN = 22;
const PLUME_CAP = 30;
const GOLDEN_ANGLE = 2.39996;

/** The ash plume over Mount Varn: a leaning column and cap of flat-shaded billows, and the ring of falling ash. */
export function buildAshPlume(crater, style) {
  const group = new THREE.Group();
  group.name = 'ash-plume';
  // Three shades of the same ash, so the column reads as rolling billows lit by the sun and not as
  // one dark shape; the lowest billows are lit from below by the crater.
  const shades = [0.46, 0.62, 0.8].map((k) => new THREE.MeshLambertMaterial({ color: style.ash.clone().multiplyScalar(k), flatShading: true, fog: false }));
  const emberLit = new THREE.MeshLambertMaterial({ color: style.ash.clone().multiplyScalar(0.55), emissive: new THREE.Color('#ff6a1e'), emissiveIntensity: 0.5, flatShading: true, fog: false });
  const billow = new THREE.IcosahedronGeometry(1, 2);
  const puffs = [];
  for (let i = 0; i < PLUME_COLUMN + PLUME_CAP; i++) {
    const inCap = i >= PLUME_COLUMN;
    const t = inCap ? (i - PLUME_COLUMN + 0.5) / PLUME_CAP : i / (PLUME_COLUMN - 1);
    const puff = new THREE.Mesh(billow, !inCap && t < 0.15 ? emberLit : shades[(i * 7) % 3]);
    puff.userData = { t, inCap, turn: (i - PLUME_COLUMN) * GOLDEN_ANGLE, seed: ((i * 37) % 11) + i * 0.17 };
    puffs.push(puff);
    group.add(puff);
  }
  // The falling ash is a veil, not a wall: thick under the cloud, thinning to streaks near the ground,
  // so the island and the sky still read through its edge. Only its outer face is drawn: from inside,
  // the fog is what the pilot sees.
  const fall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 48, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      fog: false,
      uniforms: { tint: { value: style.ash.clone().multiplyScalar(0.55) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 tint; varying vec2 vUv;',
        'void main() {',
        '  float streak = 0.72 + 0.28 * sin(vUv.x * 610.0);',
        '  float veil = mix(0.05, 0.5, pow(vUv.y, 2.0)) * streak;',
        '  gl_FragColor = vec4(tint, veil);',
        '}',
      ].join('\n'),
    }),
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
  // The cap sits over the down-wind side of the mountain, most of the way to the middle of the ash
  // fall, and is as wide as the footprint asks, up to a size that still reads as one cloud.
  const topM = ceilingM + 500;
  const capX = crater.x + (footprint.x - crater.x) * 0.75;
  const capZ = crater.z + (footprint.z - crater.z) * 0.75;
  const capRadiusM = Math.min(3000, 800 + footprint.radiusM * 0.32);
  for (const puff of puffs) {
    const { t, inCap, turn, seed } = puff.userData;
    const wobble = Math.sin(timeSec * 0.12 + seed) * 40;
    let width;
    if (inCap) {
      // Billows on a spiral, larger in the middle, sagging a little toward the rim.
      const outM = capRadiusM * Math.sqrt(t);
      width = (760 - 300 * t) * (0.85 + 0.3 * Math.abs(Math.sin(seed * 2.9)));
      puff.position.set(capX + Math.cos(turn) * outM + wobble, topM + Math.sin(seed * 3.1) * 110 - outM * 0.07, capZ + Math.sin(turn) * outM);
      puff.scale.set(width, width * 0.46, width);
    } else {
      // A narrow throat over the crater that rolls outward as it climbs.
      const lean = t * t;
      width = 180 + 560 * Math.pow(t, 1.3);
      puff.position.set(crater.x + (capX - crater.x) * lean + Math.cos(seed * 1.7) * width * 0.45 + wobble, crater.rimM + t * (topM - crater.rimM), crater.z + (capZ - crater.z) * lean + Math.sin(seed * 2.3) * width * 0.45);
      puff.scale.set(width * (0.84 + 0.16 * Math.sin(seed * 5.3)), width * 0.78, width * (0.84 + 0.16 * Math.cos(seed * 4.1)));
    }
    puff.rotation.set(seed * 0.7, seed + timeSec * 0.01, seed * 1.3);
  }
  fall.position.set(footprint.x, ceilingM / 2, footprint.z);
  fall.scale.set(footprint.radiusM, ceilingM, footprint.radiusM);
}
