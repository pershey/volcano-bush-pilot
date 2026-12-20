// Forest trees: the conifers on every patch of the island whose ground is 'forest'. Each tree is two
// stacked cones (a dark wide skirt and a lighter crown) in one instanced mesh, so seven thousand trees are
// one draw call. Spots come from a jittered grid hashed by position, thinned evenly to the target count,
// and kept 150 m off every runway and out of the towns. Size and colour vary a little from tree to tree.
// Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { clearOfRunways, clearOfZones, hash3, mergeParts, part, sharedMaterial, surfaceY, tone } from './sceneryKit.js';

const GRID_M = 42;
const JITTER_M = 17;
const REACH_M = 9200;
const TARGET_TREES = 7500;
const RUNWAY_CLEAR_M = 150;
const SEGMENTS = 7;

/** Every forest on the island as one instanced mesh of two-cone conifers; avoid is a list of { x, z, r }. */
export function buildForestTrees(world, avoid = []) {
  const spots = [];
  for (let x = -REACH_M; x <= REACH_M; x += GRID_M) {
    for (let z = -REACH_M; z <= REACH_M; z += GRID_M) {
      const jx = x + (hash3(x, z, 1) - 0.5) * 2 * JITTER_M;
      const jz = z + (hash3(z, x, 2) - 0.5) * 2 * JITTER_M;
      if (world.groundAt(jx, jz).biome !== 'forest') continue;
      spots.push([jx, jz, hash3(jx, jz, 3)]);
    }
  }
  // Groves: every 160 m patch of forest is either dense or thin, so stands read as stands from the air.
  const keep = Math.min(1, TARGET_TREES / Math.max(1, spots.length));
  const chosen = [];
  for (const s of spots) {
    const grove = hash3(Math.floor(s[0] / 160), Math.floor(s[1] / 160), 8) < 0.55 ? 1.4 : 0.5;
    if (s[2] >= keep * grove) continue;
    if (!clearOfZones(avoid, s[0], s[1]) || !clearOfRunways(world, s[0], s[1], RUNWAY_CLEAR_M)) continue;
    chosen.push(s);
  }

  const mesh = new THREE.InstancedMesh(treeGeometry(world.palette), sharedMaterial('solid'), Math.max(1, chosen.length));
  mesh.name = 'forest-trees';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const meadow = new THREE.Color(world.palette.ground.meadow);
  const tint = new THREE.Color();
  chosen.forEach(([x, z], i) => {
    const a = hash3(x, z, 5);
    const b = hash3(z, x, 6);
    const scale = 0.85 + a * 0.6;
    const y = lowestUnder(world, x, z, 2.5 * scale) - 0.4;
    q.setFromAxisAngle(up, b * Math.PI * 2);
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(scale * (0.9 + b * 0.2), scale * (0.88 + a * 0.3), scale * (0.9 + b * 0.2)));
    mesh.setMatrixAt(i, m);
    tint.setRGB(1, 1, 1).lerp(meadow, b * 0.22).multiplyScalar(0.84 + a * 0.26);
    mesh.setColorAt(i, tint);
  });
  mesh.count = chosen.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.userData.trees = chosen.length;
  return mesh;
}

/** One conifer 16 m tall at scale 1: a wide dark skirt reaching the ground and a narrower lit crown. */
function treeGeometry(palette) {
  const forest = palette.ground.forest;
  const skirt = new THREE.ConeGeometry(4.6, 10, SEGMENTS, 1, true);
  const crown = new THREE.ConeGeometry(3.1, 8.5, SEGMENTS, 1, true);
  return mergeParts([
    part(skirt, tone(forest, 0.82), [0, 5.8, 0]),
    part(crown, tone(forest, 1.12, palette.ground.meadow, 0.12), [0, 11.6, 0], [0, Math.PI / SEGMENTS, 0]),
  ]);
}

/** The lowest drawn ground under a tree's skirt, so the cone never hangs over a slope. */
function lowestUnder(world, x, z, r) {
  let lo = surfaceY(world, x, z);
  for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) lo = Math.min(lo, surfaceY(world, x + a, z + b));
  return lo;
}
