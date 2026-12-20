// Relay mast: the Saddle Relay Mast between Mount Varn and Hask Ridge. A thin triangular lattice in coral
// and cream bands (so it reads against both sky and ground), three sets of guy wires to ground anchors, a
// red lamp at the top and one halfway up that blink, and an equipment hut at its foot. Lattice and hut are
// one merged mesh, the guys one line mesh, the lamps one mesh. Imports the vendored library and the kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { findNearest, footprintSpan, hash3, mergeParts, part, solidMesh, strut, surfaceY, tone, unitBox, unitGable } from './sceneryKit.js';

const SIDE_M = 2.6;
const LEVEL_M = 4;
const BAND_M = 10;
const ANCHOR_M = 38;

/** Saddle Relay Mast: height from place.scenery.towerM (60 m when absent); the lamps blink in animateScenery. */
export function buildRelayMast(place, world) {
  const p = world.palette;
  const towerM = place.scenery?.towerM ?? 60;
  const spot = findNearest(world, place.x, place.z, (g) => !g.water, 300, 10) ?? { x: place.x, z: place.z };
  const span = footprintSpan(world, spot.x, spot.z, 3);
  const foot = span.hi + 0.6;
  const coral = tone(p.roofs.coral, 1);
  const cream = tone(p.walls, 1.02);
  const bandColor = (y) => (Math.floor((y - foot) / BAND_M) % 2 ? cream : coral);
  const corners = [0, 1, 2].map((k) => {
    const a = (k / 3) * Math.PI * 2 + 0.3;
    return [Math.cos(a) * SIDE_M / Math.sqrt(3), Math.sin(a) * SIDE_M / Math.sqrt(3)];
  });
  const at = (c, y) => [spot.x + c[0], y, spot.z + c[1]];

  const parts = [];
  parts.push(part(unitBox(), tone(p.ground.scree, 1.1), [spot.x, (span.lo - 0.5 + foot) / 2, spot.z], [0, 0, 0], [4.5, foot - span.lo + 0.5, 4.5]));
  for (let y = foot; y < foot + towerM - 0.01; y += LEVEL_M) {
    const y1 = Math.min(foot + towerM, y + LEVEL_M);
    const color = bandColor(y + 0.1);
    for (let k = 0; k < 3; k++) {
      const a = corners[k];
      const b = corners[(k + 1) % 3];
      parts.push(strut(color, at(a, y), at(a, y1), 0.42));
      parts.push(strut(color, at(a, y1), at(b, y1), 0.2));
      parts.push(strut(color, at(a, y), at(b, y1), 0.16));
    }
  }
  const top = foot + towerM;
  parts.push(part(unitBox(), tone(p.ground.basalt, 1.3), [spot.x, top + 0.3, spot.z], [0, 0, 0], [3.4, 0.6, 3.4]));
  parts.push(part(new THREE.CylinderGeometry(0.12, 0.2, 7, 5), tone(p.ground.ashcap, 1.1), [spot.x, top + 4, spot.z]));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 1.2;
    parts.push(part(new THREE.CylinderGeometry(1.1, 1.1, 0.4, 10), cream, [spot.x + Math.cos(a) * 1.9, top - 4 - k * 6, spot.z + Math.sin(a) * 1.9], [0, -a, Math.PI / 2]));
  }
  const anchors = guyAnchors(world, spot, p, parts);
  addHut(parts, world, spot, p);

  const group = new THREE.Group();
  group.name = 'saddle-relay-mast';
  group.add(solidMesh(parts, 'mast-lattice'), guyLines(spot, foot, towerM, anchors, p));

  const lampMaterial = new THREE.MeshBasicMaterial({ color: tone(p.hud.red, 1), vertexColors: true, fog: false });
  const lampGeo = new THREE.SphereGeometry(0.95, 8, 6);
  const lamps = new THREE.Mesh(mergeParts([part(lampGeo, '#ffffff', [spot.x, top + 7.8, spot.z]), part(lampGeo, '#ffffff', [spot.x + 1.6, foot + towerM / 2, spot.z])]), lampMaterial);
  lamps.name = 'mast-lamps';
  group.add(lamps);
  group.userData.animated = [{ kind: 'blink', material: lampMaterial, on: tone(p.hud.red, 1.15), off: tone(p.hud.red, 0.18), periodSec: 1.6, duty: 0.45 }];
  group.userData.footprints = [{ x: spot.x, z: spot.z, r: ANCHOR_M + 15 }];
  return group;
}

/** Three concrete anchor blocks on the ground, 120 degrees apart, where the guys come down. */
function guyAnchors(world, spot, p, parts) {
  const anchors = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.3 + hash3(spot.x, k) * 0.1;
    const x = spot.x + Math.cos(a) * ANCHOR_M;
    const z = spot.z + Math.sin(a) * ANCHOR_M;
    const y = surfaceY(world, x, z);
    parts.push(part(unitBox(), tone(p.ground.ashcap, 1.15), [x, y + 0.2, z], [0, -a, 0], [3, 1.6, 2]));
    anchors.push([x, y + 0.9, z]);
  }
  return anchors;
}

/** The guys as plain lines: one pixel wide at any range, which is how thin wires look from the air. */
function guyLines(spot, foot, towerM, anchors, p) {
  const pos = [];
  for (const anchor of anchors) {
    for (const f of [0.32, 0.64, 0.94]) pos.push(anchor[0], anchor[1], anchor[2], spot.x, foot + towerM * f, spot.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: tone(p.ground.basalt, 1.4) }));
  lines.name = 'mast-guys';
  return lines;
}

/** The equipment hut with its slate roof and a cable trough to the mast. */
function addHut(parts, world, spot, p) {
  const x = spot.x + 12;
  const z = spot.z + 9;
  const yaw = 0.3;
  const span = footprintSpan(world, x, z, 4, yaw);
  const eaves = span.hi + 3.2;
  parts.push(part(unitBox(), tone(p.walls, 0.95), [x, (span.lo - 0.5 + eaves) / 2, z], [0, yaw, 0], [5, eaves - span.lo + 0.5, 7]));
  parts.push(part(unitGable(), tone(p.roofs.slate, 1), [x, eaves, z], [0, yaw, 0], [5.8, 1.8, 7.8]));
  const y0 = surfaceY(world, spot.x, spot.z);
  parts.push(strut(tone(p.ground.basalt, 1.2), [spot.x, y0 + 0.3, spot.z], [x, surfaceY(world, x, z) + 0.3, z], 0.6));
}
