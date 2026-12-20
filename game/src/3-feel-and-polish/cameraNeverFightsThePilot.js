// A camera that never fights the pilot. The rig eases toward the pose a view asks for, but it obeys
// five rules: it never overshoots a turn, it shows only part of the bank so the horizon stays readable,
// it lifts over terrain instead of cutting through it, it keeps a look-around where the pilot left it,
// and after a crash it stops following and stays to show the wreck. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

export const CAMERA_RULES = { chaseLagSec: 0.28, cockpitLagSec: 0.05, bankShownInChase: 0.32, groundClearanceM: 3.5, lookReturnSec: 0.7, crashPullBackM: 46 };

/** The rig's own state: where the camera is, what it looks at, and the pilot's look-around offset. */
export function createCameraRig() {
  return { position: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fovDeg: 56, lookYawDeg: 0, lookPitchDeg: 0, lookHeld: false, settled: false, shake: 0 };
}

/** Ease the rig toward a view's pose for this frame without ever working against the stick. */
export function followWithoutFighting(rig, pose, flight, env, dt) {
  const lag = pose.rigid ? CAMERA_RULES.cockpitLagSec : CAMERA_RULES.chaseLagSec;
  const blend = rig.settled ? 1 - Math.exp(-dt / lag) : 1;
  if (!rig.lookHeld) {
    const back = Math.exp(-dt / CAMERA_RULES.lookReturnSec);
    rig.lookYawDeg *= back;
    rig.lookPitchDeg *= back;
  }
  if (flight.crashed) {
    // Stay with the wreck: drift back and up, keep looking at what happened.
    WANT.copy(rig.position).sub(flight.pos).setY(0);
    if (WANT.lengthSq() < 1) WANT.set(1, 0, 1);
    WANT.normalize().multiplyScalar(CAMERA_RULES.crashPullBackM).add(flight.pos);
    WANT.y = flight.pos.y + 14;
    rig.position.lerp(WANT, 1 - Math.exp(-dt / 1.4));
    rig.target.lerp(flight.pos, 1 - Math.exp(-dt / 0.5));
    rig.up.lerp(UP, 1 - Math.exp(-dt / 0.6)).normalize();
  } else {
    WANT.copy(pose.position);
    if (rig.lookYawDeg !== 0 || rig.lookPitchDeg !== 0) orbitAbout(WANT, pose.pivot ?? flight.pos, rig.lookYawDeg, rig.lookPitchDeg);
    rig.position.lerp(WANT, blend);
    rig.target.lerp(pose.target, pose.rigid ? 1 : 1 - Math.exp(-dt / (lag * 0.6)));
    rig.up.lerp(pose.up, pose.rigid ? 1 : 1 - Math.exp(-dt / 0.35)).normalize();
  }
  const floor = env.groundAt(rig.position.x, rig.position.z).heightM + CAMERA_RULES.groundClearanceM;
  if (rig.position.y < floor) rig.position.y = floor;
  rig.fovDeg += ((pose.fovDeg ?? 56) - rig.fovDeg) * Math.min(1, dt * 4);
  rig.shake = pose.shake ?? 0;
  rig.settled = true;
  return rig;
}

/** Put the rig's pose on the real camera, with the small shake a stall buffet or a rough engine adds. */
export function applyRigToCamera(rig, camera, timeSec) {
  camera.position.copy(rig.position);
  if (rig.shake > 0.001) {
    camera.position.x += Math.sin(timeSec * 47) * 0.05 * rig.shake;
    camera.position.y += Math.sin(timeSec * 61 + 1.3) * 0.07 * rig.shake;
  }
  camera.up.copy(rig.up);
  camera.lookAt(rig.target);
  if (Math.abs(camera.fov - rig.fovDeg) > 0.01) {
    camera.fov = rig.fovDeg;
    camera.updateProjectionMatrix();
  }
}

/** The pilot looks around with the mouse or the look keys; the rig holds it until they let go. */
export function pilotLooks(rig, yawDeg, pitchDeg, held) {
  rig.lookHeld = held;
  if (held) {
    rig.lookYawDeg = clamp(rig.lookYawDeg + yawDeg, -150, 150);
    rig.lookPitchDeg = clamp(rig.lookPitchDeg + pitchDeg, -25, 50);
  }
}

/** Jump straight to the wanted pose: used when a sortie starts or the view changes, never mid-manoeuvre. */
export function snapRig(rig) {
  rig.settled = false;
  rig.lookYawDeg = 0;
  rig.lookPitchDeg = 0;
}

function orbitAbout(point, pivot, yawDeg, pitchDeg) {
  OFFSET.copy(point).sub(pivot);
  OFFSET.applyAxisAngle(UP, (-yawDeg * Math.PI) / 180);
  SIDE.crossVectors(OFFSET, UP).normalize();
  OFFSET.applyAxisAngle(SIDE, (-pitchDeg * Math.PI) / 180);
  point.copy(pivot).add(OFFSET);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

const UP = new THREE.Vector3(0, 1, 0);
const WANT = new THREE.Vector3();
const OFFSET = new THREE.Vector3();
const SIDE = new THREE.Vector3();
