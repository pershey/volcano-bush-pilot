// The views a flight game is flown from. The chase view sits straight behind the tail and above
// it, with the whole aircraft in frame low in the picture, so the runway or the next ring is seen
// over its nose and never behind it;
// the cockpit view sits at the pilot's eye behind the cowl with the instrument panel under the glass;
// the fly-by view stands on the ground ahead and watches the aircraft go past;
// the quarter view is the chase moved off the right wing, with the side of the airframe in frame.
// Each view only says where the camera would like to be: the rig in 3-feel-and-polish decides how it
// gets there. Imports the vendored library only.
import * as THREE from '../../vendor/three.module.min.js';

export const VIEWS = [
  { id: 'chase', name: 'CHASE VIEW', hint: 'aircraft in frame' },
  { id: 'cockpit', name: 'COCKPIT VIEW', hint: 'instruments under the glass' },
  { id: 'flyby', name: 'FLYBY VIEW', hint: 'watch it pass from the ground' },
  { id: 'quarter', name: 'QUARTER VIEW', hint: 'chase from off the right wing' },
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
export function chaseViewPose(flight, pose = newPose(), seat = CHASE_SEAT) {
  const length = flight.spec.lengthM;
  const heading = (flight.read.headingDeg * Math.PI) / 180;
  const climb = clamp((flight.read.pitchDeg * Math.PI) / 180, -0.5, 0.5) * 0.55;
  AHEAD.set(Math.sin(heading) * Math.cos(climb), Math.sin(climb), -Math.cos(heading) * Math.cos(climb));
  RIGHT.set(Math.cos(heading), 0, Math.sin(heading));
  pose.position.copy(flight.pos).addScaledVector(AHEAD, -length * seat.back).addScaledVector(RIGHT, length * seat.right);
  pose.position.y += length * seat.up;
  pose.target.copy(flight.pos).addScaledVector(AHEAD, length * (seat.ahead ?? 9));
  pose.target.y += length * seat.lookUp;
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

/**
 * The fly-by view: a camera stood low beside the flight path ahead, watching the aircraft come up and
 * pass. Once it has gone by and is drawing away the camera is stood again further along. The rig keeps
 * it above the ground; the lens closes in as the aircraft gets farther off.
 */
export function flybyViewPose(flight, pose = newPose()) {
  const length = flight.spec.lengthM;
  const spot = pose.flyby ?? (pose.flyby = { placed: false, at: new THREE.Vector3() });
  OFFSET.copy(flight.pos).sub(spot.at);
  const distM = OFFSET.length();
  const passed = OFFSET.x * flight.vel.x + OFFSET.z * flight.vel.z > 0;
  if (!spot.placed || distM > length * 90 || (passed && distM > length * 28)) placeFlybySpot(flight, spot, length);
  pose.position.copy(spot.at);
  pose.target.copy(flight.pos);
  pose.up.set(0, 1, 0);
  pose.pivot = spot.at;
  pose.rigid = true;
  pose.fovDeg = clamp((2 * Math.atan((length * 2.2) / Math.max(1, spot.at.distanceTo(flight.pos))) * 180) / Math.PI, 18, 60);
  return pose;
}

/** The pose for a view by id. */
export function viewPose(viewId, flight, pose) {
  // Coming into the fly-by view always stands a fresh camera ahead of the aircraft.
  if (pose && pose.viewId !== viewId && pose.flyby) pose.flyby.placed = false;
  const next = viewId === 'cockpit' ? cockpitViewPose(flight, pose) : viewId === 'flyby' ? flybyViewPose(flight, pose) : chaseViewPose(flight, pose, viewId === 'quarter' ? QUARTER_SEAT : CHASE_SEAT);
  next.viewId = viewId;
  return next;
}

// Stand the fly-by camera along the ground track ahead, a little to the right of it, near the ground
// under the aircraft (or a few lengths under the aircraft when it is high).
function placeFlybySpot(flight, spot, length) {
  const speed = Math.hypot(flight.vel.x, flight.vel.z);
  const heading = (flight.read.headingDeg * Math.PI) / 180;
  const ax = speed > 5 ? flight.vel.x / speed : Math.sin(heading);
  const az = speed > 5 ? flight.vel.z / speed : -Math.cos(heading);
  const aheadM = Math.max(length * 22, Math.min(length * 45, speed * 6));
  const climbM = speed > 5 ? (flight.vel.y / speed) * aheadM : 0;
  const groundM = flight.pos.y - (flight.aero ? flight.aero.gearHeightM : 0) - (flight.read.aglFt ?? 0) * 0.3048;
  spot.at.set(flight.pos.x + ax * aheadM - az * length * 3.5, 0, flight.pos.z + az * aheadM + ax * length * 3.5);
  spot.at.y = Math.max(groundM + 4, flight.pos.y + climbM - length * 3);
  spot.placed = true;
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

// The quarter view is the same chase, sat off the right wing so the side of the airframe shows.
const QUARTER_SEAT = { back: 2.3, right: 0.72, up: 0.5, lookUp: 0.3, ahead: 7 };
const AHEAD = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const EYE = new THREE.Vector3();
const OFFSET = new THREE.Vector3();
