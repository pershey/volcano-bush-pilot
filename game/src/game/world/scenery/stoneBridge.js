// Stone bridge: Greywater Bridge, three round stone arches square across the river with a parapet on each
// side, earth ramps down to both banks and a gravel road running on across the valley. The river's line is
// found from the ground itself (the samples whose biome is 'river' near the place), so the bridge always
// spans the water it stands over. The masonry is one merged mesh and the road one draped mesh.
// Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { drapeRibbon, part, sharedMaterial, solidMesh, surfaceY, tone, unitBox } from './sceneryKit.js';

const WIDTH_M = 9;
const ARCHES = 3;

/** Greywater Bridge: length from place.scenery.spanM (110 m when absent), laid square to the river. */
export function buildStoneBridge(place, world) {
  const p = world.palette;
  const spanM = place.scenery?.spanM ?? 110;
  const river = riverLine(world, place);
  const ax = -river.dirZ;
  const az = river.dirX;
  const waterY = world.groundAt(river.x, river.z).heightM + 2.2;
  const bankA = surfaceY(world, river.x + ax * spanM / 2, river.z + az * spanM / 2);
  const bankB = surfaceY(world, river.x - ax * spanM / 2, river.z - az * spanM / 2);
  const deckY = Math.max(waterY + 15.5, bankA + 2.5, bankB + 2.5);
  const bottom = Math.min(waterY, bankA, bankB) - 6;
  const yaw = Math.atan2(-az, ax);
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(river.x, 0, river.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
  const stone = tone(p.ground.scree, 1.08);
  const capping = tone(p.ground.ashcap, 1.12);

  const parts = [part(archedBody(spanM, bottom, deckY, waterY), stone, [0, 0, 0], [0, 0, 0], [1, 1, 1], frame)];
  for (const side of [-1, 1]) {
    parts.push(part(unitBox(), capping, [0, deckY + 0.6, side * (WIDTH_M / 2 - 0.35)], [0, 0, 0], [spanM + 6, 1.3, 0.7], frame));
    for (let k = 1; k < ARCHES; k++) {
      const u = -spanM / 2 + 13 - 2.5 + k * archStep(spanM);
      parts.push(part(unitBox(), stone, [u, (bottom + waterY + 3) / 2, side * (WIDTH_M / 2)], [0, Math.PI / 4, 0], [3.5, waterY + 3 - bottom, 3.5], frame));
    }
  }
  parts.push(part(unitBox(), tone(p.runway.gravel, 0.95), [0, deckY + 0.08, 0], [0, 0, 0], [spanM + 4, 0.16, WIDTH_M - 1.4], frame));
  const roadEnds = [];
  for (const side of [-1, 1]) roadEnds.push(addRamp(parts, world, river, ax * side, az * side, spanM, deckY, stone, p));

  const group = new THREE.Group();
  group.name = 'greywater-bridge';
  group.add(solidMesh(parts, 'bridge-masonry'), roadMesh(world, roadEnds, p));
  group.userData.footprints = [{ x: river.x, z: river.z, r: spanM + 140 }];
  group.userData.deck = { x: river.x, z: river.z, y: deckY, axis: [ax, az] };
  return group;
}

/** The river's centre and direction near the place, from the ground samples tagged 'river'. */
function riverLine(world, place) {
  const pts = [];
  for (let dx = -180; dx <= 180; dx += 8) {
    for (let dz = -180; dz <= 180; dz += 8) {
      if (world.groundAt(place.x + dx, place.z + dz).biome === 'river') pts.push([place.x + dx, place.z + dz]);
    }
  }
  if (pts.length < 6) return { x: place.x, z: place.z, dirX: 0, dirZ: 1 };
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
  const cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  let sxx = 0;
  let szz = 0;
  let sxz = 0;
  for (const [x, z] of pts) {
    sxx += (x - cx) ** 2;
    szz += (z - cz) ** 2;
    sxz += (x - cx) * (z - cz);
  }
  const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  return { x: cx, z: cz, dirX: Math.cos(angle), dirZ: Math.sin(angle) };
}

function archStep(spanM) {
  return (spanM - 16 - 5) / ARCHES;
}

/** The bridge's side elevation with three round arches cut out, extruded to the deck's width. */
function archedBody(spanM, bottom, deckY, waterY) {
  const half = spanM / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half, bottom);
  shape.lineTo(half, bottom);
  shape.lineTo(half, deckY);
  shape.lineTo(-half, deckY);
  shape.lineTo(-half, bottom);
  const step = archStep(spanM);
  const opening = step - 5;
  const r = opening / 2;
  const spring = Math.min(waterY + 1, deckY - r - 1.6);
  for (let k = 0; k < ARCHES; k++) {
    const u0 = -half + 8 + 5 + k * step;
    const hole = new THREE.Path();
    hole.moveTo(u0, bottom + 0.6);
    hole.lineTo(u0, spring);
    hole.absarc(u0 + r, spring, r, Math.PI, 0, true);
    hole.lineTo(u0 + opening, bottom + 0.6);
    hole.lineTo(u0, bottom + 0.6);
    shape.holes.push(hole);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: WIDTH_M, bevelEnabled: false, curveSegments: 14 });
  geometry.translate(0, 0, -WIDTH_M / 2);
  return geometry;
}

/** A sloping earth ramp from the deck down to the bank in 10 m pieces; returns where the road meets the ground. */
function addRamp(parts, world, river, dx, dz, spanM, deckY, stone, p) {
  const yaw = Math.atan2(dx, dz);
  const earth = tone(p.ground.heath, 0.72);
  const gravel = tone(p.runway.gravel, 0.95);
  const profile = [{ d: spanM / 2, y: deckY }];
  for (let i = 0; i < 18; i++) {
    const d = profile[profile.length - 1].d + 10;
    const ground = surfaceY(world, river.x + dx * d, river.z + dz * d);
    const y = Math.max(ground + 0.4, profile[profile.length - 1].y - 1.5);
    profile.push({ d, y, ground });
    if (y <= ground + 0.45) break;
  }
  for (let i = 0; i < profile.length - 1; i++) {
    const a = profile[i];
    const b = profile[i + 1];
    const mid = (a.d + b.d) / 2;
    const x = river.x + dx * mid;
    const z = river.z + dz * mid;
    const ground = Math.min(b.ground, surfaceY(world, x, z));
    const topY = (a.y + b.y) / 2;
    const pitch = -Math.atan2(b.y - a.y, b.d - a.d);
    const length = Math.hypot(b.d - a.d, b.y - a.y) + 0.3;
    const bodyH = topY - ground + 4;
    parts.push(part(unitBox(), i === 0 ? stone : earth, [x, topY - bodyH / 2, z], [pitch, yaw, 0], [WIDTH_M + (i === 0 ? 0 : 3), bodyH, length]));
    parts.push(part(unitBox(), gravel, [x, topY + 0.1, z], [pitch, yaw, 0], [WIDTH_M - 2.4, 0.2, length]));
  }
  const end = profile[profile.length - 1].d;
  return { x: river.x + dx * end, z: river.z + dz * end, dx, dz };
}

/** The road that carries on from both ramps across the valley floor, draped on the terrain. */
function roadMesh(world, ends, p) {
  const color = tone(p.runway.gravel, 0.92);
  const pos = [];
  const col = [];
  for (const end of ends) {
    const pts = [];
    for (let d = 0; d <= 420; d += 20) {
      const bend = Math.sin(d / 160) * 18 * (d / 420);
      const x = end.x + end.dx * d - end.dz * bend;
      const z = end.z + end.dz * d + end.dx * bend;
      if (world.groundAt(x, z).water) break;
      pts.push([x, z]);
    }
    if (pts.length < 2) continue;
    const g = drapeRibbon(world, pts, () => 6, () => color, 0.35);
    pos.push(...g.attributes.position.array);
    col.push(...g.attributes.color.array);
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, sharedMaterial('drape'));
  mesh.name = 'bridge-road';
  return mesh;
}
