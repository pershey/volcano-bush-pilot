// Crater glow: the molten floor of Mount Varn's crater and the lava streams that have spilled over its
// lip. The pool is a ragged disc laid on the crater floor, bright yellow at the heart fading to orange,
// and each stream follows the steepest way down the cone, narrowing and darkening to crust at its toe.
// All of it is one unlit mesh whose brightness flickers in animateScenery. The rim's red point light lives
// in the ash plume, not here. Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { drapeRibbon, hash3, surfaceY, tone } from './sceneryKit.js';

const POOL_RADIUS_M = 235;
const RINGS = 9;
const SECTORS = 30;
const STREAM_STEP_M = 24;

/** The lava pool and its streams for a volcano place (centre from world.crater when present). */
export function buildCraterGlow(place, world) {
  const p = world.palette;
  const cx = world.crater?.x ?? place.x;
  const cz = world.crater?.z ?? place.z;
  const hot = tone(p.ring.next, 1.05);
  const lava = tone(p.ground.lava, 1);
  const crust = tone(p.ground.lava, 0.55, p.ground.basalt, 0.55);
  const pos = [];
  const col = [];
  const push = (geometry) => {
    pos.push(...geometry.attributes.position.array);
    col.push(...geometry.attributes.color.array);
    geometry.dispose();
  };
  push(poolGeometry(world, cx, cz, hot, lava));
  // Streams spill toward the south and east, the side that faces Sallow Field and most approaches.
  const starts = [0.35, 1.25, 2.35].map((a, k) => a + (hash3(cx, cz, k) - 0.5) * 0.4);
  starts.forEach((a, k) => {
    const path = streamPath(world, cx, cz, a, 58 + k * 14);
    if (path.length < 3) return;
    const widthAt = (t, i) => (44 - 34 * t) * (0.75 + 0.5 * hash3(k, i, 9));
    const colorAt = (t, i) => (t < 0.12 ? hot.clone().lerp(lava, t / 0.12) : lava.clone().lerp(crust, Math.min(1, (t - 0.12) / 0.8 + 0.15 * hash3(k, i, 10))));
    push(drapeRibbon(world, path, widthAt, colorAt, 1.4));
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeBoundingSphere();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'crater-lava';
  mesh.userData.animated = [{ kind: 'glow', material, base: new THREE.Color(0.86, 0.86, 0.86), amp: 0.14, rate: 1.1 }];
  return mesh;
}

/** A ragged disc of rings and sectors whose every vertex sits just above the drawn crater floor. */
function poolGeometry(world, cx, cz, hot, lava) {
  const edge = [];
  for (let s = 0; s < SECTORS; s++) edge.push(POOL_RADIUS_M * (0.78 + 0.3 * hash3(s, cx, 17)));
  const vertex = (ring, s) => {
    const a = ((s % SECTORS) / SECTORS) * Math.PI * 2;
    const r = (ring / RINGS) * edge[s % SECTORS];
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    return [x, surfaceY(world, x, z) + 1.6, z];
  };
  const pos = [];
  const col = [];
  for (let ring = 0; ring < RINGS; ring++) {
    const c0 = hot.clone().lerp(lava, Math.min(1, (ring / RINGS) * 1.3));
    const c1 = hot.clone().lerp(lava, Math.min(1, ((ring + 1) / RINGS) * 1.3));
    for (let s = 0; s < SECTORS; s++) {
      const a = vertex(ring, s);
      const b = vertex(ring, s + 1);
      const c = vertex(ring + 1, s + 1);
      const d = vertex(ring + 1, s);
      for (const [v, k] of [[a, c0], [c, c1], [b, c0], [a, c0], [d, c1], [c, c1]]) {
        pos.push(...v);
        col.push(k.r, k.g, k.b);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geometry;
}

/** From the crater lip outward, each step taking the lowest of a fan of headings near the last one. */
function streamPath(world, cx, cz, angle, steps) {
  let x = cx + Math.cos(angle) * 420;
  let z = cz + Math.sin(angle) * 420;
  let heading = angle;
  const path = [[cx + Math.cos(angle) * 300, cz + Math.sin(angle) * 300], [x, z]];
  for (let i = 0; i < steps; i++) {
    let best = null;
    for (let k = -3; k <= 3; k++) {
      const h = heading + k * 0.16;
      const nx = x + Math.cos(h) * STREAM_STEP_M;
      const nz = z + Math.sin(h) * STREAM_STEP_M;
      const y = world.groundAt(nx, nz).heightM + Math.abs(k) * 0.6;
      if (!best || y < best.y) best = { x: nx, z: nz, h, y };
    }
    if (world.groundAt(best.x, best.z).water) break;
    x = best.x;
    z = best.z;
    heading = best.h;
    path.push([x, z]);
  }
  return path;
}
