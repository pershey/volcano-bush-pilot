// Stands the mission's targets in the world. Every target the current stage lists becomes a marker the
// pilot can see: a hoop for a gate, a flat ring on the ground for a drop zone, a wide ring in the air
// for an orbit, and for a landing an approach gate standing on short final, so the runway is always
// seen through the ring that leads to it.
import * as THREE from '../../../vendor/three.module.min.js';
import { buildTargetRing, placeTargetRing, runwayApproachPoint, aimPastThresholdM } from '../../1-complete-flight-game/runwayAndTargetRings.js';

const APPROACH_GATE = { beforeThresholdM: 420, radiusM: 42, glideDeg: 3.6 };

/** A pool of markers that is re-used from frame to frame. */
export function createTargetMarkers(world) {
  const group = new THREE.Group();
  group.name = 'mission-targets';
  world.scene.add(group);
  return { world, group, pool: new Map(), used: new Set() };
}

/** Show exactly the targets given: the next one in the bright colour, later ones dimmer, done ones green. */
export function syncTargetMarkers(markers, targets, timeSec) {
  const { world, pool, used } = markers;
  const colors = world.palette.ring;
  used.clear();
  targets.forEach((target, index) => {
    const spec = markerSpec(world, target);
    if (!spec) return;
    const key = `${spec.shape}:${Math.round(spec.radiusM)}:${index}`;
    let ring = pool.get(key);
    if (!ring) {
      ring = buildTargetRing(spec.radiusM, colors.next);
      pool.set(key, ring);
      markers.group.add(ring);
    }
    used.add(key);
    ring.visible = true;
    placeTargetRing(ring, spec.x, spec.y, spec.z, spec.headingDeg);
    ring.rotation.x = spec.flat ? -Math.PI / 2 : 0;
    const color = target.status === 'done' ? colors.done : target.status === 'next' ? colors.next : colors.later;
    ring.userData.material.color.set(color);
    ring.userData.halo.color.set(color);
    const pulse = target.status === 'next' ? 1 + 0.05 * Math.sin(timeSec * 4) : 1;
    ring.scale.setScalar(pulse);
  });
  for (const [key, ring] of pool) if (!used.has(key)) ring.visible = false;
}

/** Where the approach gate for a runway target stands, for the HUD tag and the autopilot. */
export function approachGateFor(world, fieldId) {
  const field = world.fieldById(fieldId);
  if (!field) return null;
  const point = runwayApproachPoint(field, APPROACH_GATE.beforeThresholdM, APPROACH_GATE.glideDeg);
  return { x: point.x, y: point.y, z: point.z, headingDeg: field.headingDeg, radiusM: APPROACH_GATE.radiusM, field, glideDeg: glidePathDegFor(world, field) };
}

/**
 * The glide path a strip's slope lights are set to: the autopilot's standard 3.6 degrees, or steeper
 * where the ground before the threshold would cut the line, worked out the same way the autopilot
 * does it. Measured once per strip and kept on the world.
 */
export function glidePathDegFor(world, field) {
  world.glideDegById = world.glideDegById ?? new Map();
  const known = world.glideDegById.get(field.id);
  if (known !== undefined) return known;
  const rad = (field.headingDeg * Math.PI) / 180;
  const aimM = aimPastThresholdM(field);
  const thresholdX = field.x - Math.sin(rad) * (field.lengthM / 2);
  const thresholdZ = field.z + Math.cos(rad) * (field.lengthM / 2);
  let slope = Math.tan((APPROACH_GATE.glideDeg * Math.PI) / 180);
  for (let back = 25; back <= 3500; back += 25) {
    const groundM = world.groundAt(thresholdX - Math.sin(rad) * back, thresholdZ + Math.cos(rad) * back).heightM;
    slope = Math.max(slope, (groundM + 14 - field.elevationM) / (back + aimM));
  }
  const deg = (Math.atan(slope) * 180) / Math.PI;
  world.glideDegById.set(field.id, deg);
  return deg;
}

function markerSpec(world, target) {
  if (target.kind === 'runway') {
    const gate = approachGateFor(world, target.fieldId);
    return gate ? { shape: 'gate', ...gate, flat: false } : null;
  }
  if (target.kind === 'ring' || target.kind === 'point' || target.kind === 'pass' || target.kind === 'plume') {
    return { shape: 'ring', x: target.x, y: target.y, z: target.z, radiusM: Math.max(30, Math.min(target.radiusM ?? 50, 90)), headingDeg: target.headingDeg ?? 0, flat: false };
  }
  if (target.kind === 'zone') {
    return { shape: 'zone', x: target.x, y: world.groundAt(target.x, target.z).heightM + 3, z: target.z, radiusM: target.radiusM ?? 100, headingDeg: 0, flat: true };
  }
  if (target.kind === 'orbit') {
    return { shape: 'orbit', x: target.x, y: target.y, z: target.z, radiusM: target.radiusM ?? 600, headingDeg: 0, flat: true };
  }
  return null;
}
