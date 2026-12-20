// Lighthouse: Brine Point Light on the north-east cape. A tapering tower in cream and coral bands on a
// stone plinth, a dark gallery, a glass lantern with a lamp that ignores the fog, a red cap, and two long
// faint cones of light that sweep the sea. The keeper's cottage stands at its foot. The stone, paint and
// cottage are one merged mesh; glass, lamp and beams are three more. Imports the vendored library and kit.
import * as THREE from '../../../../vendor/three.module.min.js';
import { findNearest, footprintSpan, mergeParts, part, solidMesh, surfaceY, tone, unitBox, unitGable } from './sceneryKit.js';

const BANDS = 6;
const BEAM_LENGTH_M = 260;
const BEAM_RADIUS_M = 10;

/** Brine Point Light: tower height from place.scenery.towerM (28 m when absent); the beams turn in animateScenery. */
export function buildLighthouse(place, world) {
  const p = world.palette;
  const towerM = place.scenery?.towerM ?? 28;
  const spot = findNearest(world, place.x, place.z, (g) => !g.water, 400, 10) ?? { x: place.x, z: place.z };
  const span = footprintSpan(world, spot.x, spot.z, 6);
  const base = span.lo - 1;
  const top = span.hi + 2 + towerM;
  const cream = tone(p.walls, 1.02);
  const coral = tone(p.roofs.coral, 1);
  const dark = tone(p.ground.basalt, 1.1);

  const parts = [];
  parts.push(part(new THREE.CylinderGeometry(5.4, 6.2, span.hi + 2 - base, 8), tone(p.ground.scree, 1.05), [spot.x, (base + span.hi + 2) / 2, spot.z]));
  const towerBase = span.hi + 2;
  const bandH = towerM / BANDS;
  for (let b = 0; b < BANDS; b++) {
    const r0 = 3.6 - (b / BANDS) * 1.2;
    const r1 = 3.6 - ((b + 1) / BANDS) * 1.2;
    parts.push(part(new THREE.CylinderGeometry(r1, r0, bandH, 14, 1, true), b % 2 ? coral : cream, [spot.x, towerBase + bandH * (b + 0.5), spot.z]));
  }
  parts.push(part(new THREE.CylinderGeometry(3.7, 3.3, 0.8, 14), dark, [spot.x, top + 0.4, spot.z]));
  parts.push(part(new THREE.CylinderGeometry(2.3, 2.3, 0.5, 12), dark, [spot.x, top + 0.9, spot.z]));
  parts.push(part(new THREE.CylinderGeometry(2.3, 2.3, 0.5, 12), dark, [spot.x, top + 4.4, spot.z]));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    parts.push(part(unitBox(), dark, [spot.x + Math.cos(a) * 2.2, top + 2.7, spot.z + Math.sin(a) * 2.2], [0, 0, 0], [0.25, 3.2, 0.25]));
  }
  parts.push(part(new THREE.ConeGeometry(2.9, 2.8, 12), coral, [spot.x, top + 6.05, spot.z]));
  parts.push(part(new THREE.SphereGeometry(0.45, 6, 4), dark, [spot.x, top + 7.6, spot.z]));
  addCottage(parts, world, spot, p);

  const group = new THREE.Group();
  group.name = 'brine-point-light';
  group.add(solidMesh(parts, 'lighthouse-tower'));

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 3.0, 12, 1, true), new THREE.MeshLambertMaterial({ color: tone(p.hud.teal, 0.8), transparent: true, opacity: 0.5, depthWrite: false }));
  glass.position.set(spot.x, top + 2.65, spot.z);
  glass.name = 'lighthouse-lantern-glass';
  const lampMaterial = new THREE.MeshBasicMaterial({ color: tone(p.ring.next, 1.05, '#ffffff', 0.4), fog: false });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), lampMaterial);
  lamp.position.set(spot.x, top + 2.6, spot.z);
  lamp.name = 'lighthouse-lamp';

  const beams = new THREE.Mesh(beamGeometry(p), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beams.position.set(spot.x, top + 2.6, spot.z);
  beams.name = 'lighthouse-beams';
  beams.frustumCulled = false;
  group.add(glass, lamp, beams);

  group.userData.animated = [
    { kind: 'spin', object: beams, radPerSec: (Math.PI * 2) / 9, phase: 0 },
    { kind: 'glow', material: lampMaterial, base: lampMaterial.color.clone(), amp: 0.15, rate: 0.7 },
  ];
  group.userData.footprints = [{ x: spot.x, z: spot.z, r: 60 }];
  return group;
}

/** Two thin cones, apex at the lamp, pointing opposite ways and tipped a little down toward the sea. */
function beamGeometry(p) {
  const parts = [];
  for (const side of [1, -1]) {
    const cone = new THREE.ConeGeometry(BEAM_RADIUS_M, BEAM_LENGTH_M, 14, 1, true);
    cone.translate(0, -BEAM_LENGTH_M / 2, 0);
    parts.push(part(cone, tone(p.ring.next, 0.7, '#ffffff', 0.5), [0, 0, 0], [0, 0, side * (Math.PI / 2 + 0.035)]));
  }
  return mergeParts(parts);
}

/** The keeper's cottage and a lean-to store, a few metres from the tower on the landward side. */
function addCottage(parts, world, spot, p) {
  const best = findNearest(world, spot.x - 22, spot.z + 14, (g, x, z) => !g.water && Math.hypot(x - spot.x, z - spot.z) > 16, 120, 6) ?? { x: spot.x - 22, z: spot.z + 14 };
  const yaw = Math.atan2(best.x - spot.x, best.z - spot.z) + Math.PI / 2;
  const span = footprintSpan(world, best.x, best.z, 6, yaw);
  const eaves = span.hi + 4.2;
  parts.push(part(unitBox(), tone(p.walls, 0.97), [best.x, (span.lo - 0.6 + eaves) / 2, best.z], [0, yaw, 0], [7, eaves - span.lo + 0.6, 11]));
  parts.push(part(unitGable(), tone(p.roofs.coral, 0.9), [best.x, eaves, best.z], [0, yaw, 0], [7.8, 3, 11.8]));
  const sx = best.x + Math.cos(yaw) * 6;
  const sz = best.z - Math.sin(yaw) * 6;
  const y = surfaceY(world, sx, sz);
  parts.push(part(unitBox(), tone(p.roofs.slate, 1.1), [sx, y + 1.2, sz], [0, yaw, 0], [4, 3.2, 5]));
  parts.push(part(unitBox(), tone(p.walls, 0.88), [(best.x + spot.x) / 2, surfaceY(world, (best.x + spot.x) / 2, (best.z + spot.z) / 2) + 0.15, (best.z + spot.z) / 2], [0, yaw + Math.PI / 2, 0], [2.4, 0.5, Math.hypot(best.x - spot.x, best.z - spot.z)]));
}
