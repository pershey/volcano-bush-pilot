// The two views a flight game is flown from. The chase view sits straight behind the tail and above
// it, with the whole aircraft in frame low in the picture, so the runway or the next ring is seen
// over its nose and never behind it;
// the cockpit view sits at the pilot's eye behind the cowl with the instrument panel under the glass.
// Each view only says where the camera would like to be: the rig in 3-feel-and-polish decides how it
// gets there. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

export const VIEWS = [
  { id: 'chase', name: 'CHASE VIEW', hint: 'aircraft in frame' },
  { id: 'cockpit', name: 'COCKPIT VIEW', hint: 'instruments under the glass' },
];

// Where the chase camera sits, in aircraft lengths from the airframe.
// It is high enough that the airframe sits below the runway or ring it is flying at, and lookUp sets
// the aim point so the horizon stays just above mid-frame with the sky in the picture.
export const CHASE_SEAT = { back: 2.4, right: 0, up: 0.66, lookUp: 0.42 };

/**
 * The chase view: straight behind the tail and above it, looking past the nose along the flight path.
 * The height keeps the airframe under the runway or the ring it is flying at, never over it, and
 * shows the top of the wing so bank reads at a glance.
 */
export function chaseViewPose(flight, pose = newPose()) {
  const length = flight.spec.lengthM;
  const heading = (flight.read.headingDeg * Math.PI) / 180;
  const climb = clamp((flight.read.pitchDeg * Math.PI) / 180, -0.5, 0.5) * 0.55;
  AHEAD.set(Math.sin(heading) * Math.cos(climb), Math.sin(climb), -Math.cos(heading) * Math.cos(climb));
  RIGHT.set(Math.cos(heading), 0, Math.sin(heading));
  pose.position.copy(flight.pos).addScaledVector(AHEAD, -length * CHASE_SEAT.back).addScaledVector(RIGHT, length * CHASE_SEAT.right);
  pose.position.y += length * CHASE_SEAT.up;
  pose.target.copy(flight.pos).addScaledVector(AHEAD, length * 9);
  pose.target.y += length * CHASE_SEAT.lookUp;
  const bank = (flight.read.rollDeg * Math.PI) / 180 * 0.32;
  pose.up.set(0, 1, 0).addScaledVector(RIGHT, Math.sin(bank)).normalize();
  pose.pivot = flight.pos;
  pose.rigid = false;
  pose.fovDeg = 56 + clamp((flight.read.kt - flight.spec.cruiseKt) / flight.spec.cruiseKt, 0, 0.5) * 10;
  return pose;
}

/** The cockpit view: the pilot's eye, bolted to the airframe, looking down the cowl. */
export function cockpitViewPose(flight, pose = newPose()) {
  const length = flight.spec.lengthM;
  EYE.set(0, length * 0.102, -length * 0.3).applyQuaternion(flight.quat);
  pose.position.copy(flight.pos).add(EYE);
  AHEAD.set(0, -0.035, -1).applyQuaternion(flight.quat);
  pose.target.copy(pose.position).addScaledVector(AHEAD, 200);
  pose.up.set(0, 1, 0).applyQuaternion(flight.quat);
  pose.pivot = pose.position;
  pose.rigid = true;
  pose.fovDeg = 68;
  return pose;
}

/** The pose for a view by id. */
export function viewPose(viewId, flight, pose) {
  return viewId === 'cockpit' ? cockpitViewPose(flight, pose) : chaseViewPose(flight, pose);
}

/** The view after this one: the camera key cycles through them. */
export function nextView(viewId) {
  const index = VIEWS.findIndex((view) => view.id === viewId);
  return VIEWS[(index + 1) % VIEWS.length].id;
}

/** The display name of a view, as the HUD's control strip shows it. */
export function viewName(viewId) {
  return (VIEWS.find((view) => view.id === viewId) ?? VIEWS[0]).name;
}

function newPose() {
  return { position: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), pivot: null, rigid: false, fovDeg: 56, shake: 0 };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

const AHEAD = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const EYE = new THREE.Vector3();
