// Where the aircraft is actually going, not where its nose points. The flight path marker follows the
// velocity: on the way down to a runway it sits where that line meets the strip's height, the spot the
// wheels will touch if nothing changes; otherwise it rides the path a few hundred metres ahead. It is
// placed through the real camera, so it is true in every view. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

/** A point on the present flight path, `aheadM` metres along the velocity; null when barely moving. */
export function flightPathPoint(flight, aheadM, out = new THREE.Vector3()) {
  const speed = flight.vel.length();
  if (speed < 5) return null;
  return out.copy(flight.pos).addScaledVector(flight.vel, aheadM / speed);
}

/**
 * Where the wheels meet ground at `groundM` if the path holds: the point, the seconds to it and the
 * distance over the ground. Null when not descending or when the meeting point is past `maxM`.
 */
export function touchdownPrediction(flight, groundM, gearHeightM = 0, maxM = 7000) {
  const sinkMs = -flight.vel.y;
  if (sinkMs < 0.3) return null;
  const seconds = Math.max(0, flight.pos.y - gearHeightM - groundM) / sinkMs;
  const distanceM = Math.hypot(flight.vel.x, flight.vel.z) * seconds;
  if (distanceM > maxM) return null;
  return { x: flight.pos.x + flight.vel.x * seconds, y: groundM, z: flight.pos.z + flight.vel.z * seconds, seconds, distanceM };
}

/**
 * A world point on the 1280 x 800 stage through the camera this frame. Null when it is behind the
 * camera or outside `area` (the open part of the picture), so the marker never lands on a panel.
 */
export function projectToStage(point, camera, stage, area) {
  camera.updateMatrixWorld();
  SCREEN.set(point.x, point.y, point.z).project(camera);
  if (SCREEN.z > 1 || SCREEN.z < -1) return null;
  const x = (SCREEN.x * 0.5 + 0.5) * stage.width;
  const y = (-SCREEN.y * 0.5 + 0.5) * stage.height;
  if (area && (x < area.left || x > area.right || y < area.top || y > area.bottom)) return null;
  return { x, y };
}

/** The marker's drawing in stage pixels: a ring, a wing each side of it and a short fin on top. */
export const MARKER_SHAPE = { ringRadiusPx: 7, wingPx: 12, finPx: 7, linePx: 2, color: '#7dff9a' };

const SCREEN = new THREE.Vector3();
