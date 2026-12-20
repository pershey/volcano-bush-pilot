// Controls that answer at every speed. The same key press should give about the same roll and pitch
// rate whether the aircraft is hanging on the stall or diving at the red line: near the stall the
// surfaces go to full throw, at speed the throw is eased off, and the stick always slews instead of
// snapping so a tap is a nudge and a hold is a command. Imports nothing.

export const CONTROL_FEEL = { onsetPerSec: 4.2, releasePerSec: 6.5, throttlePerSec: 0.55, mouseYokeGain: 1.6, targetResponse: 0.85 };

/** The stick, pedals and throttle as the aircraft sees them: every axis from -1 to 1, throttle 0 to 1. */
export function createStick(throttle = 0) {
  return { pitch: 0, roll: 0, yaw: 0, throttle, brake: 0, gain: 1, buffet: 0 };
}

/** Move the stick toward what the pilot is asking for, scaled so the answer is even across the speed range. */
export function answerControls(stick, pilot, flight, dt) {
  const gain = speedGain(flight);
  const want = {
    pitch: clamp(pilot.pitch + (pilot.yoke ? pilot.yoke.y * CONTROL_FEEL.mouseYokeGain : 0), -1, 1) * gain,
    roll: clamp(pilot.roll + (pilot.yoke ? pilot.yoke.x * CONTROL_FEEL.mouseYokeGain : 0), -1, 1) * gain,
    yaw: clamp(pilot.yaw, -1, 1) * Math.max(gain, 0.75),
  };
  for (const axis of ['pitch', 'roll', 'yaw']) {
    const rate = Math.abs(want[axis]) > Math.abs(stick[axis]) ? CONTROL_FEEL.onsetPerSec : CONTROL_FEEL.releasePerSec;
    stick[axis] = approach(stick[axis], want[axis], rate * dt);
  }
  if (pilot.throttleSet !== null && pilot.throttleSet !== undefined) stick.throttle = approach(stick.throttle, pilot.throttleSet, CONTROL_FEEL.throttlePerSec * 1.6 * dt);
  else stick.throttle = clamp(stick.throttle + pilot.throttle * CONTROL_FEEL.throttlePerSec * dt, 0, 1);
  stick.brake = pilot.brake ? 1 : 0;
  stick.gain = gain;
  stick.buffet = stallBuffet(flight);
  return stick;
}

/** How much of the full control throw a full key press commands at this airspeed. */
export function speedGain(flight) {
  const bite = aerodynamicBite(flight);
  return clamp(CONTROL_FEEL.targetResponse / Math.max(bite, 0.05), 0.5, 1);
}

/** The share of its still-air rate the aircraft can reach right now, from dynamic pressure alone. */
export function aerodynamicBite(flight) {
  const ratio = Math.max(flight.read.trueKt ?? flight.read.kt ?? 0, 1) / flight.spec.cruiseKt;
  const q = ratio * ratio;
  return q / (0.32 + 0.68 * q);
}

/** What the pilot reads on the HUD: how well the controls are answering, in percent of the cruise response. */
export function controlResponsePct(flight) {
  return Math.round(Math.min(1, (speedGain(flight) * aerodynamicBite(flight)) / CONTROL_FEEL.targetResponse) * 100);
}

/** 0 in clean flight rising to 1 at the stall: shakes the stick and the camera before the wing lets go. */
export function stallBuffet(flight) {
  if (flight.onGround) return 0;
  const margin = flight.read.stallMarginKt ?? 99;
  return clamp(1 - margin / 9, 0, 1);
}

function approach(value, target, step) {
  if (value < target) return Math.min(target, value + step);
  return Math.max(target, value - step);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
