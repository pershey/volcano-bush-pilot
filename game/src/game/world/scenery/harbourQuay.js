// Harbour quay: Port Sallow's waterfront. A long stone quay on the shore nearest the town, a timber pier
// on piles running out to sea, one tall amber dock crane over the berth, two warehouses behind the quay,
// two small cargo ships moored alongside and a handful of fishing boats at the pier. The shore is found
// from the ground (the nearest 'sea' sample), so the quay faces open water. Stone, crane and sheds are one
// merged mesh; each cargo ship and the fishing fleet are one mesh each so they can ride the swell.
// Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { footprintSpan, part, shipHull, solidMesh, strut, tone, unitBox, unitGable } from './sceneryKit.js';

const QUAY_LENGTH_M = 260;
const QUAY_TOP_M = 2.6;
const QUAY_FACE_M = 30;
const PIER_AT_M = 112;
const PIER_LENGTH_M = 140;
const WATER_Y = 0.5;

/** Port Sallow's quay, pier, crane, warehouses and moored ships; ships bob in animateScenery. */
export function buildHarbourQuay(place, world) {
  const p = world.palette;
  const shore = findShore(world, place);
  const yaw = Math.atan2(shore.sx, shore.sz);
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(shore.x, 0, shore.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
  const toWorld = (u, v) => new THREE.Vector3(u, 0, v).applyMatrix4(frame);
  const stone = tone(p.ground.scree, 1.1);
  const dark = tone(p.ground.basalt, 1.4);
  const timber = tone(p.ground.heath, 0.55);
  const amber = tone(p.hud.amber, 0.95);

  const parts = [];
  const q = (at, scale, color, rot = [0, 0, 0]) => parts.push(part(unitBox(), color, at, rot, scale, frame));
  q([0, (QUAY_TOP_M - 5) / 2, (QUAY_FACE_M - 14) / 2], [QUAY_LENGTH_M, QUAY_TOP_M + 5, QUAY_FACE_M + 14], stone);
  q([0, QUAY_TOP_M + 0.25, QUAY_FACE_M - 0.6], [QUAY_LENGTH_M, 0.5, 1.2], dark);
  for (let u = -QUAY_LENGTH_M / 2 + 12; u < QUAY_LENGTH_M / 2; u += 22) q([u, QUAY_TOP_M + 0.6, QUAY_FACE_M - 2], [0.9, 1.2, 0.9], dark);
  q([PIER_AT_M, 2.1, QUAY_FACE_M + PIER_LENGTH_M / 2], [7, 0.6, PIER_LENGTH_M], timber);
  for (let v = QUAY_FACE_M + 8; v < QUAY_FACE_M + PIER_LENGTH_M; v += 13) {
    for (const side of [-1, 1]) q([PIER_AT_M + side * 3, -1.2, v], [0.8, 6.4, 0.8], tone(timber, 0.8));
  }
  q([PIER_AT_M, 2.6, QUAY_FACE_M + PIER_LENGTH_M - 3], [7, 0.8, 6], tone(p.walls, 0.9));
  addCrane(parts, frame, amber, dark);
  const sheds = [];
  for (const [u, len] of [[-70, 40], [28, 34]]) {
    const at = toWorld(u, -34);
    if (world.groundAt(at.x, at.z).water) continue;
    const span = footprintSpan(world, at.x, at.z, 14, yaw);
    const eaves = span.hi + 8;
    parts.push(part(unitBox(), tone(p.walls, 0.82, p.ground.ashcap, 0.3), [at.x, (span.lo - 0.6 + eaves) / 2, at.z], [0, yaw + Math.PI / 2, 0], [18, eaves - span.lo + 0.6, len]));
    parts.push(part(unitGable(), tone(p.roofs.slate, 1.05), [at.x, eaves, at.z], [0, yaw + Math.PI / 2, 0], [19, 4.5, len + 1]));
    sheds.push({ x: at.x, z: at.z, r: len / 2 + 14 });
  }

  const group = new THREE.Group();
  group.name = 'port-sallow-harbour';
  group.add(solidMesh(parts, 'harbour-quay'));
  group.userData.animated = [];
  const ships = [
    { u: -50, length: 76, beam: 12, hull: tone(p.roofs.slate, 0.78), cargo: [p.ground.fieldC, p.hud.teal, p.roofs.coral, p.hud.amber] },
    { u: 42, length: 60, beam: 10.5, hull: tone(p.roofs.coral, 0.78), cargo: [p.ground.fieldB, p.walls, p.hud.teal] },
  ];
  ships.forEach((s, k) => {
    const mesh = solidMesh(cargoShip(s, p), `harbour-cargo-ship-${k}`);
    const at = toWorld(s.u, QUAY_FACE_M + s.beam / 2 + 1.6);
    mesh.position.set(at.x, WATER_Y, at.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw;
    group.add(mesh);
    group.userData.animated.push({ kind: 'bob', object: mesh, baseY: WATER_Y, phase: k * 2.1, amp: 0.25, rollAmp: 0.012, pitchAmp: 0.005 });
  });
  const fleet = solidMesh(fishingBoats(frame, p), 'harbour-fishing-boats');
  group.add(fleet);
  group.userData.animated.push({ kind: 'bob', object: fleet, baseY: 0, phase: 0.7, amp: 0.18, rollAmp: 0, pitchAmp: 0 });
  const mid = toWorld(0, 0);
  group.userData.footprints = [{ x: mid.x, z: mid.z, r: QUAY_LENGTH_M / 2 + 15 }, ...sheds];
  return group;
}

/** The nearest open sea from the place: the last dry point on that line and the seaward direction. */
function findShore(world, place) {
  let best = null;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    const sx = Math.cos(a);
    const sz = Math.sin(a);
    for (let d = 0; d < 2600; d += 10) {
      if (world.groundAt(place.x + sx * d, place.z + sz * d).biome === 'sea') {
        if (!best || d < best.d) best = { d, sx, sz };
        break;
      }
    }
  }
  if (!best) return { x: place.x, z: place.z, sx: 0, sz: 1 };
  const back = Math.max(0, best.d - 12);
  return { x: place.x + best.sx * back, z: place.z + best.sz * back, sx: best.sx, sz: best.sz };
}

/** A portal crane on the quay edge with its jib reaching out over the berth. */
function addCrane(parts, frame, amber, dark) {
  const u = -40;
  const v = 20;
  const base = QUAY_TOP_M;
  for (const [a, b] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) parts.push(part(unitBox(), amber, [u + a, base + 7, v + b], [0, 0, 0], [1.1, 14, 1.1], frame));
  parts.push(part(unitBox(), amber, [u, base + 14.5, v], [0, 0, 0], [11.5, 1.4, 9.5], frame));
  parts.push(part(unitBox(), amber, [u, base + 17, v - 1], [0, 0, 0], [5, 3.6, 6], frame));
  parts.push(part(unitBox(), dark, [u, base + 17.4, v + 2.05], [0, 0, 0], [3.6, 1.4, 0.2], frame));
  parts.push(part(unitBox(), amber, [u, base + 20, v + 14], [0, 0, 0], [1.6, 1.6, 46], frame));
  parts.push(part(unitBox(), dark, [u, base + 19, v - 10], [0, 0, 0], [4, 3, 4], frame));
  const tip = new THREE.Vector3(u, base + 19.2, v + 36).applyMatrix4(frame);
  const knee = new THREE.Vector3(u, base + 18.6, v + 4).applyMatrix4(frame);
  const hook = new THREE.Vector3(u, base + 7, v + 34).applyMatrix4(frame);
  parts.push(strut(amber, [knee.x, knee.y, knee.z], [tip.x, tip.y + 3.5, tip.z], 0.5));
  parts.push(strut(dark, [tip.x, tip.y, tip.z], [hook.x, hook.y, hook.z], 0.25));
}

/** A small cargo ship in its own frame: hull, deck, hatch cargo, white bridge house aft and a funnel. */
function cargoShip(s, p) {
  const parts = [];
  const h = s.length / 2;
  parts.push(part(shipHull(s.length, s.beam, 6.5), s.hull, [0, -3, 0]));
  parts.push(part(shipHull(s.length - 1.2, s.beam - 1.2, 0.3), tone(p.ground.scree, 0.85), [0, 3.4, 0]));
  parts.push(part(shipHull(s.length + 0.2, s.beam + 0.2, 0.8), tone(p.walls, 0.9), [0, 2.4, 0]));
  const holdStart = -h + 18;
  const holdLen = s.length - 30;
  s.cargo.forEach((hex, k) => {
    const len = holdLen / s.cargo.length - 1.5;
    parts.push(part(unitBox(), tone(hex, 0.95), [holdStart + (k + 0.5) * (holdLen / s.cargo.length), 5.1, 0], [0, 0, 0], [len, 3.2, s.beam - 3]));
  });
  parts.push(part(unitBox(), tone(p.walls, 1.02), [-h + 8, 7.5, 0], [0, 0, 0], [9, 8, s.beam - 1.6]));
  parts.push(part(unitBox(), tone(p.ground.basalt, 1.4), [-h + 10.2, 10.6, 0], [0, 0, 0], [4.7, 1.2, s.beam - 1.4]));
  parts.push(part(new THREE.CylinderGeometry(1.3, 1.5, 5, 8), tone(p.roofs.coral, 1.05), [-h + 5, 13.5, 0]));
  parts.push(part(new THREE.CylinderGeometry(0.25, 0.3, 12, 5), tone(p.walls, 0.85), [h - 9, 9.5, 0]));
  return parts;
}

/** Five fishing boats tied up along both sides of the pier, in world coordinates. */
function fishingBoats(frame, p) {
  const parts = [];
  const hulls = [p.walls, p.hud.teal, p.roofs.coral, p.walls, p.ground.fieldB];
  for (let k = 0; k < 5; k++) {
    const side = k % 2 ? 1 : -1;
    const boat = new THREE.Matrix4().compose(new THREE.Vector3(PIER_AT_M + side * 7.2, WATER_Y, QUAY_FACE_M + 22 + k * 22), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2 + side * 0.04), new THREE.Vector3(1, 1, 1)).premultiply(frame);
    parts.push(part(shipHull(13, 4.4, 2.6), tone(hulls[k], 0.92), [0, -1.2, 0], [0, 0, 0], [1, 1, 1], boat));
    parts.push(part(unitBox(), tone(p.walls, 1), [-2, 2.6, 0], [0, 0, 0], [3.2, 2.6, 3], boat));
    parts.push(part(new THREE.CylinderGeometry(0.12, 0.15, 6, 4), tone(p.ground.basalt, 1.5), [2.5, 4.2, 0], [0, 0, 0], [1, 1, 1], boat));
  }
  return parts;
}
