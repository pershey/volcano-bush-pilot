// The weather in the sky. The world calls these two: dressSkyForFront when the sky is re-styled (with
// no front, for the title) and again when a sortie's run has picked its weather front; animateWeatherSky
// once a frame. Each front's `sky` block (drawing only, it changes nothing that is flown) says what the
// clouds look like: fair cumulus, a sea deck, lens clouds in the mountain's lee, a squall line with rain
// under it, or thin streaks over a band of blown sand. Clouds are flat-shaded billows like the plume's,
// lit by the hour's sun, laid out from a fixed seed so a front always brings the same sky, and drifted
// down the front's wind. Three instanced meshes at most: clouds, rain and dust.
import * as THREE from '../../../vendor/three.module.min.js';
import { frontById } from '../../content/fronts/index.js';
import { CLOUD_GATHERINGS, skyForFront } from '../../4-look-and-originality/weatherAndDamageYouCanSee.js';

const TILE_M = 48000; // clouds live on a square tile that wraps around the camera
const FADE_M = 6000; // and shrink away over the last stretch before its edge
const GOLDEN_ANGLE = 2.39996;

/** Dress the sky for a weather front; `weather` is run.weather ({ id, name, payMul, state, read }) or null. */
export function dressSkyForFront(world, weather) {
  clearWeatherSky(world);
  if (!world.styled) return;
  const style = world.styled.style;
  // No front yet (the title, the hangar, the briefing): the default front's fair sky.
  const front = frontById(weather?.id ?? 'settled-air');
  const sky = skyForFront(front);
  if (!(sky.gather in CLOUD_GATHERINGS)) console.error(`sky: unknown gather ${sky.gather}`);
  const fromDeg = weather?.state?.fromDeg ?? world.windDeg ?? 270;
  const rad = (fromDeg * Math.PI) / 180;
  const down = { x: -Math.sin(rad), z: Math.cos(rad) }; // where the air goes
  const across = { x: -down.z, z: down.x };
  const rand = seeded(`${front?.id ?? 'calm'}:sky`);
  const crater = world.crater;

  const clouds = layOutClouds(sky, rand, down, across, crater);
  const billows = [];
  for (const cloud of clouds) shapeCloud(cloud, sky, rand, billows);

  const group = new THREE.Group();
  group.name = 'weather-sky';
  // Lit by the hour's sun, pulled toward the front's own colour, darkened by its shade; the emissive
  // part keeps the flat undersides from going muddy when seen from below.
  const tint = new THREE.Color(sky.tint);
  const toTint = Math.min(1, sky.tintAmount * 2);
  const light = new THREE.Color('#ffffff').lerp(style.sun, 0.3).lerp(tint, toTint);
  const glow = style.horizon.clone().lerp(tint, toTint).multiplyScalar(0.6 * sky.shade);
  const cloudMesh = new THREE.InstancedMesh(
    billowGeometry(),
    new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: glow, flatShading: true, fog: true }),
    Math.max(1, billows.length),
  );
  cloudMesh.name = 'weather-clouds';
  cloudMesh.count = billows.length;
  cloudMesh.frustumCulled = false;
  const color = new THREE.Color();
  billows.forEach((b, i) => {
    color.copy(light).multiplyScalar(sky.shade * b.light);
    cloudMesh.setColorAt(i, color);
  });
  if (cloudMesh.instanceColor) cloudMesh.instanceColor.needsUpdate = true;
  group.add(cloudMesh);

  // Rain hangs under the cells that carry it: a ring of streaks, thick at the cloud, thin at the ground.
  const wet = sky.rain > 0 ? clouds.filter((c) => c.cell) : [];
  let rainMesh = null;
  if (wet.length) {
    rainMesh = new THREE.InstancedMesh(rainGeometry(), rainMaterial(style.ash.clone().lerp(new THREE.Color('#6d7680'), 0.6), sky.rain), wet.length);
    rainMesh.name = 'weather-rain';
    rainMesh.frustumCulled = false;
    rainMesh.renderOrder = 2;
    group.add(rainMesh);
  }

  // Blown sand: wide, low, see-through billows in rows across the wind, upwind of the island.
  const dust = [];
  if (sky.dust > 0) {
    for (let row = 0; row < 3; row++) {
      for (let j = 0; j < 14; j++) {
        const lat = -15000 + (j + 0.5 * (row % 2)) * 2200 + (rand() - 0.5) * 900;
        const back = 3000 + row * 3200 + (rand() - 0.5) * 1200;
        const w = 2300 * (0.8 + 0.5 * rand());
        dust.push({ x0: -down.x * back + across.x * lat, z0: -down.z * back + across.z * lat, y: 0, sx: w * 1.4, sy: 420 + 320 * rand(), sz: w * 0.7, yaw: yawFor(across) });
      }
    }
  }
  let dustMesh = null;
  if (dust.length) {
    const sand = new THREE.Color(world.palette.ground.heath).lerp(new THREE.Color(world.palette.ground.beach), 0.5);
    dustMesh = new THREE.InstancedMesh(
      billowGeometry(),
      new THREE.MeshLambertMaterial({ color: sand, emissive: sand.clone().multiplyScalar(0.35), flatShading: true, transparent: true, opacity: 0.42 * sky.dust, depthWrite: false, fog: true }),
      dust.length,
    );
    dustMesh.name = 'weather-dust';
    dustMesh.frustumCulled = false;
    dustMesh.renderOrder = 1;
    group.add(dustMesh);
  }

  // The whole dome leans toward the front's own colour: slate under a squall, ochre in the dry blow.
  const dome = world.styled.sky?.material?.uniforms;
  if (dome) {
    dome.zenith.value = style.zenith.clone().lerp(tint, sky.tintAmount * 0.8);
    dome.horizon.value = style.horizon.clone().lerp(tint, sky.tintAmount);
  }

  world.scene.add(group);
  world.weatherSky = { group, clouds, billows, dust, wet, cloudMesh, rainMesh, dustMesh, drift: { x: down.x * sky.driftMs, z: down.z * sky.driftMs }, down };
}

/** Once a frame: drift what the front put in the sky and keep it around the camera. */
export function animateWeatherSky(world, camera, timeSec) {
  const ws = world.weatherSky;
  if (!ws) return;
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const cam = camera.position;
  const avoid = plumeAvoidance(world);
  for (const cloud of ws.clouds) {
    const x = wrapAround(cloud.x0 + ws.drift.x * t, cam.x);
    const z = wrapAround(cloud.z0 + ws.drift.z * t, cam.z);
    cloud.x = x;
    cloud.z = z;
    cloud.k = edgeFade(x - cam.x, z - cam.z) * clearOfPlume(avoid, cloud, x, z);
  }
  const mesh = ws.cloudMesh;
  for (let i = 0; i < ws.billows.length; i++) {
    const b = ws.billows[i];
    const c = b.cloud;
    const k = c.k;
    place(mesh, i, c.x + b.ox * k, b.y, c.z + b.oz * k, b.sx * k, b.sy * k, b.sz * k, b.quat);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (ws.rainMesh) {
    for (let i = 0; i < ws.wet.length; i++) {
      const c = ws.wet[i];
      const r = c.widthM * 0.42 * c.k;
      place(ws.rainMesh, i, c.x, c.baseM + 40, c.z, r, (c.baseM + 120) * Math.min(1, c.k * 4), r, IDENTITY);
    }
    ws.rainMesh.instanceMatrix.needsUpdate = true;
  }
  if (ws.dustMesh) {
    for (let i = 0; i < ws.dust.length; i++) {
      // The sand band holds its ground off the upwind coast; each billow surges down the wind and back.
      const d = ws.dust[i];
      const surge = Math.sin(t * 0.07 + i * 1.7) * 700;
      const x = wrapAround(d.x0 + ws.down.x * surge, cam.x);
      const z = wrapAround(d.z0 + ws.down.z * surge, cam.z);
      const k = edgeFade(x - cam.x, z - cam.z);
      place(ws.dustMesh, i, x, d.y, z, d.sx * k, d.sy * k, d.sz * k, d.quat ?? (d.quat = yawQuat(d.yaw)));
    }
    ws.dustMesh.instanceMatrix.needsUpdate = true;
  }
}

// ---- layout ----

/** Where the clouds stand for a front: its own pattern, plus a share of clouds spread evenly. */
function layOutClouds(sky, rand, down, across, crater) {
  const out = [];
  const total = Math.max(0, Math.round(sky.clouds));
  const even = sky.gather === 'scattered' || sky.gather === 'streaks' ? total : Math.round(total * sky.scatter);
  const shaped = total - even;
  const add = (x, z, opts = {}) => out.push({ x0: x, z0: z, x, z, k: 1, ...opts });
  if (sky.gather === 'onshore') {
    // A deck banked against the south coast, thickest over the sea, frayed at its inland edge.
    for (let i = 0; i < shaped; i++) {
      const lane = (i + 0.5) / shaped;
      add(-20000 + lane * 40000 + (rand() - 0.5) * 1600, 1500 + Math.pow(rand(), 0.8) * 15000, { size: 0.8 + 0.6 * rand() });
    }
  } else if (sky.gather === 'lee-waves') {
    // Lens clouds stand still in rows across the wind, one row per wave crest behind the mountain.
    const rows = 4;
    const per = Math.max(1, Math.round(shaped / rows));
    for (let row = 0; row < rows; row++) {
      for (let j = 0; j < per; j++) {
        const lat = -9000 + (j + 0.5 + (rand() - 0.5) * 0.5) * (18000 / per);
        const along = 4000 + row * 3800 + (rand() - 0.5) * 700;
        add(crater.x + down.x * along + across.x * lat, crater.z + down.z * along + across.z * lat, { yaw: yawFor(across), size: 0.8 + 0.5 * rand(), lift: row * 160 });
      }
    }
  } else if (sky.gather === 'squall-line') {
    // Cells in a ragged line across the wind, rolling in off the lava plain; most of them raining.
    const cx = -5300 - down.x * 2500;
    const cz = -900 - down.z * 2500;
    for (let i = 0; i < shaped; i++) {
      const lat = -17000 + (i + 0.5) * (34000 / shaped) + (rand() - 0.5) * 1200;
      const back = (i % 2) * 2600 + (rand() - 0.5) * 1400;
      add(cx + across.x * lat - down.x * back, cz + across.z * lat - down.z * back, { cell: rand() < 0.8, size: 0.85 + 0.45 * rand() });
    }
  }
  for (let i = 0; i < even; i++) {
    // Evenly spread with a jitter: a grid on the tile, one cloud per cell, so no two pile up.
    const n = Math.ceil(Math.sqrt(even));
    const gx = i % n;
    const gz = Math.floor(i / n);
    const x = -TILE_M / 2 + ((gx + 0.15 + 0.7 * rand()) * TILE_M) / n;
    const z = -TILE_M / 2 + ((gz + 0.15 + 0.7 * rand()) * TILE_M) / n;
    const streak = sky.gather === 'streaks';
    add(x, z, { yaw: streak ? yawFor(down) : rand() * Math.PI, size: (sky.gather === 'scattered' || streak ? 0.6 : 0.45) + 0.8 * rand(), scrap: !streak && sky.gather !== 'scattered' });
  }
  return out;
}

/** The billows of one cloud: flat-bottomed puffs round a heap, stretched along the cloud's long axis. */
function shapeCloud(cloud, sky, rand, billows) {
  const w = sky.widthM * (cloud.size ?? 1);
  const scrap = cloud.scrap === true;
  const stretch = scrap ? 1.4 : sky.stretch;
  const puff = scrap ? 0.35 : sky.puff;
  const yaw = cloud.yaw ?? rand() * Math.PI;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const baseM = sky.baseM + (cloud.lift ?? 0) + (rand() - 0.5) * 240;
  cloud.baseM = baseM;
  cloud.widthM = w;
  cloud.reachM = w * 0.6 * Math.max(1, stretch);
  const quat = yawQuat(yaw);
  cloud.topM = baseM;
  const push = (lx, lz, y, sx, sy, sz, light) => {
    // Local offsets turn with the cloud: x is its long axis. A billow stands 1.25 of its height scale.
    cloud.topM = Math.max(cloud.topM, y + sy * 1.25);
    billows.push({ cloud, ox: lx * cos + lz * sin, oz: -lx * sin + lz * cos, y, sx, sy, sz, quat, light });
  };
  const n = scrap ? 3 : 5 + Math.floor(rand() * 3);
  const spread = w * 0.48;
  for (let i = 0; i < n; i++) {
    const turn = i * GOLDEN_ANGLE + rand();
    const out = i === 0 ? 0 : spread * Math.sqrt(i / n);
    const s = w * (i === 0 ? 0.42 : 0.34 - 0.12 * (out / spread)) * (0.85 + 0.3 * rand());
    push(Math.cos(turn) * out * stretch, Math.sin(turn) * out, baseM, s * stretch, s * puff * (i === 0 ? 1.25 : 1), s, i === 0 ? 1 : 0.9);
  }
  if (sky.towers && cloud.cell) {
    // A towering cell: nested domes standing on the same flat base, each narrower and taller than the
    // last (no ledges, one heaped tower), and a flat anvil spread over the top.
    for (let j = 1; j <= 3; j++) {
      const s = w * (0.4 - j * 0.07);
      push((rand() - 0.5) * w * 0.1, (rand() - 0.5) * w * 0.1, baseM, s, (w * (0.3 + 0.28 * j)) / 1.25, s, 1 + j * 0.06);
    }
    push(w * 0.16, 0, baseM + w * 0.98, w * 0.7, w * 0.11, w * 0.5, 1.2);
  }
}

// ---- motion ----

function plumeAvoidance(world) {
  const plume = world.styled?.plume?.userData;
  const crater = world.crater;
  const avoid = { cx: crater.x, cz: crater.z, cr: 1400, px: 0, pz: 0, pr: 0, bottomM: Infinity };
  if (!plume?.puffs) return avoid;
  let sx = 0;
  let sz = 0;
  let n = 0;
  for (const p of plume.puffs) {
    if (!p.userData.inCap) continue;
    sx += p.position.x;
    sz += p.position.z;
    n++;
  }
  if (!n || (sx === 0 && sz === 0)) return avoid;
  avoid.px = sx / n;
  avoid.pz = sz / n;
  for (const p of plume.puffs) {
    if (!p.userData.inCap) continue;
    avoid.pr = Math.max(avoid.pr, Math.hypot(p.position.x - avoid.px, p.position.z - avoid.pz) + p.scale.x);
    avoid.bottomM = Math.min(avoid.bottomM, p.position.y - p.scale.y);
  }
  return avoid;
}

/** 1 clear of the ash, shrinking to 0 where a cloud would sink into the plume's column or its cap. */
function clearOfPlume(avoid, cloud, x, z) {
  const reach = cloud.reachM;
  const column = (Math.hypot(x - avoid.cx, z - avoid.cz) - avoid.cr - reach * 0.5) / reach;
  // A cloud that stays under the cap's lowest billow passes beneath it untouched.
  const cap = avoid.pr > 0 && cloud.topM > avoid.bottomM - 60 ? (Math.hypot(x - avoid.px, z - avoid.pz) - avoid.pr - reach * 0.4) / reach : 1;
  return smooth(Math.min(column, cap));
}

function wrapAround(v, centre) {
  const d = v - centre + TILE_M / 2;
  return centre + (d - Math.floor(d / TILE_M) * TILE_M) - TILE_M / 2;
}

function edgeFade(dx, dz) {
  const edge = TILE_M / 2 - Math.max(Math.abs(dx), Math.abs(dz));
  return smooth(edge / FADE_M);
}

function smooth(v) {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
}

const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const IDENTITY = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function place(mesh, i, x, y, z, sx, sy, sz, quat) {
  P.set(x, y, z);
  S.set(Math.max(1e-3, sx), Math.max(1e-3, sy), Math.max(1e-3, sz));
  M.compose(P, quat, S);
  mesh.setMatrixAt(i, M);
}

function yawFor(dir) {
  // The yaw that points a cloud's local x axis along a ground direction (x east, z south).
  return Math.atan2(-dir.z, dir.x);
}

function yawQuat(yaw) {
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw);
}

// ---- shapes and materials ----

/** A low-poly billow with a flat underside, standing on y = 0. */
function billowGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(-0.25, pos.getY(i)) + 0.25);
  geometry.computeVertexNormals();
  return geometry;
}

/** An open cylinder hanging down from y = 0 to y = -1. */
function rainGeometry() {
  const geometry = new THREE.CylinderGeometry(1, 1.2, 1, 20, 1, true);
  geometry.translate(0, -0.5, 0);
  return geometry;
}

function rainMaterial(tint, amount) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    fog: false,
    uniforms: { tint: { value: tint }, amount: { value: amount } },
    vertexShader: [
      'varying vec2 vUv;',
      'void main() {',
      '  vUv = uv;',
      '  vec4 p = vec4(position, 1.0);',
      '  #ifdef USE_INSTANCING',
      '  p = instanceMatrix * p;',
      '  #endif',
      '  gl_Position = projectionMatrix * modelViewMatrix * p;',
      '}',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 tint; uniform float amount; varying vec2 vUv;',
      'void main() {',
      '  float streak = 0.55 + 0.45 * sin(vUv.x * 150.0 + vUv.y * 9.0);',
      '  float veil = mix(0.06, 0.42, pow(vUv.y, 1.6)) * streak * amount;',
      '  gl_FragColor = vec4(tint, veil);',
      '}',
    ].join('\n'),
  });
}

function clearWeatherSky(world) {
  const ws = world.weatherSky;
  if (!ws) return;
  world.scene.remove(ws.group);
  for (const mesh of [ws.cloudMesh, ws.rainMesh, ws.dustMesh]) {
    if (!mesh) continue;
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.dispose();
  }
  world.weatherSky = null;
}

/** A small seeded generator (mulberry32 over a string hash): the same front, the same sky. */
function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
