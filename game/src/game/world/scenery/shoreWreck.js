// Shore wreck: the old coaster aground on Wreck Sands. Her back is broken: the stern section lies heeled
// over and half sunk in the sand, the bow sits apart at a sharper angle, the mast has snapped and its top
// lies on the beach, and everything is rust. She lies along the waterline the ground itself reports, a
// little above the sea. One merged mesh. Imports the vendored library and the scenery kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { findNearest, part, shipHull, solidMesh, strut, surfaceY, tone, unitBox } from './sceneryKit.js';

const STERN_M = 38;
const BOW_M = 22;
const BEAM_M = 10;
const DEPTH_M = 7;

/** The wreck on the beach nearest the place, lying along the shore; null-safe if no beach is found. */
export function buildShoreWreck(place, world) {
  const p = world.palette;
  const site = beachSite(world, place);
  const yaw = Math.atan2(site.sx, site.sz) + 0.25;
  const ground = surfaceY(world, site.x, site.z);
  const ship = new THREE.Matrix4().compose(new THREE.Vector3(site.x, ground - 2.4, site.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));
  const rust = tone(p.ground.fieldC, 0.62, p.ground.basalt, 0.2);
  const rustDark = tone(p.ground.fieldC, 0.42, p.ground.basalt, 0.35);
  const deck = tone(p.ground.scree, 0.72);
  const paint = tone(p.walls, 0.72, p.ground.ashcap, 0.4);

  const stern = section(ship, [-STERN_M / 2 - 1.5, 0, 0], [0, 0, 0.24]);
  const bow = section(ship, [BOW_M / 2 + 1.5, -0.6, 0.6], [0.05, -0.13, 0.36]);
  const parts = [];
  parts.push(part(unitBox(), rust, [0, DEPTH_M / 2, 0], [0, 0, 0], [STERN_M, DEPTH_M, BEAM_M], stern));
  parts.push(part(unitBox(), deck, [0, DEPTH_M + 0.05, 0], [0, 0, 0], [STERN_M - 1.4, 0.3, BEAM_M - 1.4], stern));
  parts.push(part(unitBox(), rustDark, [STERN_M / 2 - 0.4, DEPTH_M / 2, 0], [0, 0, 0], [0.9, DEPTH_M, BEAM_M - 0.6], stern));
  parts.push(part(unitBox(), paint, [-STERN_M / 2 + 7, DEPTH_M + 3.2, 0], [0, 0, 0], [8, 6.4, BEAM_M - 2], stern));
  parts.push(part(unitBox(), rustDark, [-STERN_M / 2 + 9, DEPTH_M + 6.7, 0], [0, 0, 0], [4.5, 0.8, BEAM_M - 1.4], stern));
  parts.push(part(new THREE.CylinderGeometry(0.9, 1.1, 3.6, 7), rustDark, [-STERN_M / 2 + 3.5, DEPTH_M + 7.2, 0], [0.2, 0, 0], [1, 1, 1], stern));
  parts.push(part(new THREE.CylinderGeometry(0.35, 0.4, 7.5, 6), rustDark, [4, DEPTH_M + 3.7, 0], [0, 0, -0.12], [1, 1, 1], stern));
  parts.push(part(shipHull(BOW_M * 2, BEAM_M, DEPTH_M), rust, [0, 0, 0], [0, 0, 0], [0.5, 1, 1], bow));
  parts.push(part(unitBox(), rustDark, [-BOW_M / 2 + 0.4, DEPTH_M / 2, 0], [0, 0, 0], [0.9, DEPTH_M, BEAM_M - 0.6], bow));
  parts.push(part(unitBox(), deck, [0, DEPTH_M - 0.05, 0], [0, 0, 0], [BOW_M - 4, 0.3, BEAM_M - 2.5], bow));

  // The snapped mast top lies on the sand beside the hull, pointing up the beach.
  const lx = Math.cos(yaw);
  const lz = -Math.sin(yaw);
  const ax = site.x + lx * 2 - site.sx * 13;
  const az = site.z + lz * 2 - site.sz * 13;
  const bx = ax + lx * 10 - site.sx * 7;
  const bz = az + lz * 10 - site.sz * 7;
  parts.push(strut(rustDark, [ax, surfaceY(world, ax, az) + 0.3, az], [bx, surfaceY(world, bx, bz) + 0.3, bz], 0.7));
  const cx = (ax + bx) / 2;
  const cz = (az + bz) / 2;
  parts.push(strut(rustDark, [cx - site.sz * 2.5, surfaceY(world, cx, cz) + 0.3, cz + site.sx * 2.5], [cx + site.sz * 2.5, surfaceY(world, cx, cz) + 0.3, cz - site.sx * 2.5], 0.35));
  for (let k = 0; k < 5; k++) {
    const t = k / 4;
    const dx = site.x + lx * (t * 46 - 23) + site.sx * (6 + (k % 2) * 4);
    const dz = site.z + lz * (t * 46 - 23) + site.sz * (6 + (k % 2) * 4);
    parts.push(part(unitBox(), tone(p.ground.basalt, 1.2), [dx, surfaceY(world, dx, dz) + 0.1, dz], [0.2, k * 1.3, 0.1], [3 + k % 3, 1.1, 2.2]));
  }

  const mesh = solidMesh(parts, 'wreck-sands-wreck');
  const group = new THREE.Group();
  group.name = 'wreck-sands';
  group.add(mesh);
  group.userData.footprints = [{ x: site.x, z: site.z, r: 60 }];
  return group;
}

/** A hull section's matrix inside the ship's frame: offset, then heel and twist. */
function section(ship, offset, rot) {
  const local = new THREE.Matrix4().compose(new THREE.Vector3(...offset), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')), new THREE.Vector3(1, 1, 1));
  return local.premultiply(ship);
}

/** A dry beach point a few metres up from the waterline nearest the place, with the seaward direction. */
function beachSite(world, place) {
  const sea = findNearest(world, place.x, place.z, (g) => g.biome === 'sea', 2500, 15);
  if (!sea) return { x: place.x, z: place.z, sx: 0, sz: 1 };
  let sx = sea.x - place.x;
  let sz = sea.z - place.z;
  const len = Math.hypot(sx, sz) || 1;
  sx /= len;
  sz /= len;
  let x = sea.x;
  let z = sea.z;
  for (let d = 0; d < 300; d += 3) {
    x = sea.x - sx * d;
    z = sea.z - sz * d;
    const g = world.groundAt(x, z);
    if (!g.water && g.heightM > 1.6) break;
  }
  return { x: x - sx * 8, z: z - sz * 8, sx, sz };
}
