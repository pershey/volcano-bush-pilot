// Town houses: the streets and roofs of Port Sallow, Ostrel and Hask. Streets run out from a plaza like
// spokes (with a ring road in the bigger towns), houses stand along both sides facing the street, and a
// grey stone church with a tall tower marks the plaza. Walls and roofs are two instanced meshes per town
// and the streets one draped mesh, so a town of 120 houses costs three draw calls. Houses keep off water,
// runways (120 m round every strip) and steep ground. Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { clearOfRunways, clearOfZones, drapeRibbon, footprintSpan, hash3, instancedPieces, sharedMaterial, surfaceY, tone } from './sceneryKit.js';

const STREET_OFFSET_M = 11;
const LOT_SPACING_M = 15;
const MAX_RISE_M = 4.6;

let pieces = null;

/** A town, village or hamlet: houses from place.scenery { houses, spreadM, roof }, a church and the streets. */
export function buildTownHouses(place, world, avoid = []) {
  const s = place.scenery ?? {};
  const count = s.houses ?? 20;
  const spread = s.spreadM ?? 300;
  const palette = world.palette;
  const roofHex = palette.roofs[s.roof] ?? palette.roofs.coral;
  const streets = layStreets(place, spread, count);
  const lots = chooseLots(place, world, streets, count, avoid);
  const church = findChurchSite(place, world, avoid);

  pieces = pieces ?? instancedPieces();
  const total = lots.length + (church ? 2 : 0);
  const walls = new THREE.InstancedMesh(pieces.walls, sharedMaterial('solid'), Math.max(1, total));
  const roofs = new THREE.InstancedMesh(pieces.roof, sharedMaterial('solid'), Math.max(1, total));
  walls.name = `${place.id}-walls`;
  roofs.name = `${place.id}-roofs`;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const put = (mesh, i, x, y, z, yaw, sx, sy, sz, color) => {
    q.setFromAxisAngle(up, yaw);
    mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
    mesh.setColorAt(i, color);
  };

  lots.forEach((lot, i) => {
    const h = hash3(lot.x, lot.z, 7);
    const width = 6 + h * 1.6;
    const length = 8 + hash3(lot.z, lot.x, 3) * 3;
    const storey = h > 0.78 ? 7.4 : 4.6 + hash3(lot.x, 11, lot.z) * 0.9;
    const base = lot.span.lo - 0.6;
    const eaves = lot.span.hi + storey;
    const wallTint = h < 0.16 ? tone(palette.walls, 0.97, palette.ground.beach, 0.55) : tone(palette.walls, 0.9 + hash3(i, 5) * 0.12);
    put(walls, i, lot.x, base, lot.z, lot.yaw, width, eaves - base, length, wallTint);
    put(roofs, i, lot.x, eaves, lot.z, lot.yaw, width + 0.9, 2.4 + width * 0.12, length + 0.9, tone(roofHex, 0.84 + hash3(i, 9) * 0.24));
  });
  if (church) {
    const i = lots.length;
    const stone = tone(palette.ground.scree, 1.12);
    const slate = tone(palette.roofs.slate, 0.95);
    const c = Math.cos(church.yaw);
    const sn = Math.sin(church.yaw);
    const nave = { x: church.x - sn * 5, z: church.z - c * 5 };
    const tower = { x: church.x + sn * 12, z: church.z + c * 12 };
    put(walls, i, nave.x, church.span.lo - 0.8, nave.z, church.yaw, 11, church.span.hi - church.span.lo + 9.5, 24, stone);
    put(roofs, i, nave.x, church.span.hi + 8.7, nave.z, church.yaw, 12, 5.5, 25, slate);
    const towerTop = church.span.hi + 24;
    put(walls, i + 1, tower.x, church.span.lo - 0.8, tower.z, church.yaw, 7, towerTop - church.span.lo + 0.8, 7, tone(palette.ground.scree, 1.02));
    put(roofs, i + 1, tower.x, towerTop, tower.z, church.yaw, 7.6, 11, 7.6, slate);
  }
  walls.count = total;
  roofs.count = total;
  walls.instanceMatrix.needsUpdate = true;
  roofs.instanceMatrix.needsUpdate = true;
  walls.computeBoundingSphere();
  roofs.computeBoundingSphere();

  const group = new THREE.Group();
  group.name = `town-${place.id}`;
  const builtR = lots.reduce((r, l) => Math.max(r, Math.hypot(l.x - place.x, l.z - place.z)), 60) + 25;
  const used = streets.map((pts) => pts.filter((q) => Math.hypot(q[0] - place.x, q[1] - place.z) <= builtR)).filter((pts) => pts.length > 1);
  group.add(walls, roofs, streetMesh(place, world, used));
  group.userData.footprints = [{ x: place.x, z: place.z, r: spread * 1.1 }];
  group.userData.houses = lots.length;
  return group;
}

/** Spokes out of the plaza, gently bent, plus a ring road when the town is big enough. */
function layStreets(place, spread, count) {
  const spokes = Math.max(4, Math.min(8, Math.round(spread / 95) + 2));
  const turn = hash3(place.x, place.z, 1) * Math.PI * 2;
  const streets = [];
  for (let k = 0; k < spokes; k++) {
    const a0 = turn + (k / spokes) * Math.PI * 2 + (hash3(k, place.x) - 0.5) * 0.35;
    const reach = spread * (0.7 + hash3(place.z, k) * 0.35);
    const pts = [];
    for (let d = 18; d <= reach; d += 20) {
      const a = a0 + Math.sin(d / 140 + k) * 0.12;
      pts.push([place.x + Math.cos(a) * d, place.z + Math.sin(a) * d]);
    }
    streets.push(pts);
  }
  if (count > 40) {
    for (const ringR of [spread * 0.24, spread * 0.42]) {
      const pts = [];
      const n = Math.round((ringR * Math.PI * 2) / 20);
      for (let i = 0; i <= n; i++) {
        const a = turn + (i / n) * Math.PI * 2;
        const r = ringR * (1 + Math.sin(a * 3 + place.x) * 0.06);
        pts.push([place.x + Math.cos(a) * r, place.z + Math.sin(a) * r]);
      }
      streets.push(pts);
    }
  }
  return streets;
}

/** Lots on both sides of every street, nearest the plaza first, keeping off water, strips and cliffs. */
function chooseLots(place, world, streets, count, avoid) {
  const candidates = [];
  for (const pts of streets) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const len = Math.hypot(bx - ax, bz - az);
      const dirX = (bx - ax) / len;
      const dirZ = (bz - az) / len;
      for (let t = 0; t < len; t += LOT_SPACING_M) {
        for (const side of [-1, 1]) {
          const x = ax + dirX * t - dirZ * side * STREET_OFFSET_M;
          const z = az + dirZ * t + dirX * side * STREET_OFFSET_M;
          const d = Math.hypot(x - place.x, z - place.z);
          candidates.push({ x, z, yaw: Math.atan2(dirX, dirZ), rank: d + hash3(x, z, 2) * 90 });
        }
      }
    }
  }
  candidates.sort((a, b) => a.rank - b.rank);
  const lots = [];
  for (const c of candidates) {
    if (lots.length >= count) break;
    if (Math.hypot(c.x - place.x, c.z - place.z) < 30) continue;
    if (lots.some((l) => Math.abs(l.x - c.x) < 11 && Math.abs(l.z - c.z) < 11)) continue;
    if (!siteIsDry(world, c.x, c.z, 7) || !clearOfRunways(world, c.x, c.z, 120) || !clearOfZones(avoid, c.x, c.z)) continue;
    const span = footprintSpan(world, c.x, c.z, 5.5, c.yaw);
    if (span.rise > MAX_RISE_M) continue;
    lots.push({ ...c, span });
  }
  return lots;
}

/** The church stands on the plaza, or on the nearest dry, level spot to it. */
function findChurchSite(place, world, avoid) {
  for (let r = 0; r <= 120; r += 15) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const x = place.x + Math.cos(a) * r;
      const z = place.z + Math.sin(a) * r;
      if (!siteIsDry(world, x, z, 16) || !clearOfRunways(world, x, z, 120) || !clearOfZones(avoid, x, z)) continue;
      const yaw = hash3(place.x, place.z, 4) * Math.PI;
      const span = footprintSpan(world, x, z, 13, yaw);
      if (span.rise < 6) return { x, z, yaw, span };
    }
  }
  return null;
}

function siteIsDry(world, x, z, r) {
  for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (world.groundAt(x + a, z + b).water) return false;
  return true;
}

/** The streets as gravel ribbons on the ground, broken where they would cross water. */
function streetMesh(place, world, streets) {
  const parts = [];
  const color = tone(world.palette.runway.asphalt, 1.3, world.palette.runway.gravel, 0.3);
  for (const pts of streets) {
    let run = [];
    const flush = () => {
      if (run.length > 1) parts.push(drapeRibbon(world, run, () => 6, () => color, 0.35));
      run = [];
    };
    for (const p of pts) {
      if (world.groundAt(p[0], p[1]).water || !clearOfRunways(world, p[0], p[1], 40)) flush();
      else run.push(p);
    }
    flush();
  }
  const geometry = parts.length ? mergeRibbons(parts) : new THREE.BufferGeometry();
  const mesh = new THREE.Mesh(geometry, sharedMaterial('drape'));
  mesh.name = `${place.id}-streets`;
  return mesh;
}

function mergeRibbons(list) {
  const pos = [];
  const col = [];
  for (const g of list) {
    pos.push(...g.attributes.position.array);
    col.push(...g.attributes.color.array);
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return geometry;
}
