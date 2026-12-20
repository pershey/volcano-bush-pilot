// The flight model: lift, drag, thrust and weight on one rigid aircraft, stepped at a fixed rate.
// Lift and drag come from angle of attack and airspeed, so throttle sets the climb and attitude sets
// the speed; the wing stalls, the wheels roll on whatever surface is under them, and every contact
// with the ground is reported as a touchdown or a crash with the numbers that caused it.
// Imports the vendored library only (for vectors and quaternions).
import * as THREE from '../../vendor/three.module.min.js';

export const KT = 0.514444;
export const FT = 0.3048;
export const FUEL_KG_PER_L = 0.72;
export const FIXED_STEP = 1 / 120;
const GRAVITY = 9.81;
const ROLLING_DRAG = { asphalt: 0.03, gravel: 0.05, basalt: 0.045, grass: 0.075, sand: 0.12, meadow: 0.1, heath: 0.11, fieldA: 0.1, fieldB: 0.1, fieldC: 0.1, beach: 0.13, scree: 0.2, ashcap: 0.2 };
const WRECKING_GROUND = { forest: 'trees', lava: 'lava', sea: 'ditched', lake: 'ditched', river: 'ditched' };

/** A new aircraft state from a resolved spec: where it is, how it points, what it carries. */
export function createFlight(spec, start) {
  const flight = {
    spec,
    aero: aeroFromSpec(spec),
    pos: new THREE.Vector3(start.x, start.y, start.z),
    vel: new THREE.Vector3(),
    quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(((start.pitchDeg ?? 0) * Math.PI) / 180, (-start.headingDeg * Math.PI) / 180, 0, 'YXZ')),
    rates: { pitch: 0, roll: 0, yaw: 0 },
    throttle: start.throttle ?? 0,
    flaps: start.flaps ?? 0,
    fuelL: start.fuelL ?? spec.maxFuelL,
    cargoKg: start.cargoKg ?? 0,
    engineOn: true,
    onGround: start.onGround ?? false,
    crashed: false,
    stalled: false,
    trimKt: spec.cruiseKt * 0.8,
    mods: neutralMods(),
    read: {},
    bounces: 0,
    airborneSec: 0,
  };
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(flight.quat);
  flight.vel.copy(forward).multiplyScalar((start.kt ?? 0) * KT);
  refreshReadout(flight, new THREE.Vector3(), 0, 0, 1, start.groundM ?? 0);
  return flight;
}

/** One fixed step of flight. Returns the events of this step: liftoff, touchdown, bounce, stall, crash. */
export function stepFlight(flight, stick, env, dt) {
  const events = [];
  if (flight.crashed) return events;
  const { spec, aero, mods } = flight;
  const massKg = spec.emptyKg + flight.cargoKg + flight.fuelL * FUEL_KG_PER_L;
  const rho = 1.225 * Math.exp(-flight.pos.y / 9000);

  // Air-relative velocity in the aircraft's own axes: +x right wing, +y up, -z nose.
  AIR.copy(flight.vel).sub(env.wind);
  const tas = AIR.length();
  INVERSE.copy(flight.quat).invert();
  BODY.copy(AIR).applyQuaternion(INVERSE);
  const alpha = tas > 2 ? Math.atan2(-BODY.y, Math.max(-BODY.z, 0.5)) : 0;
  const beta = tas > 2 ? Math.asin(clamp(BODY.x / tas, -1, 1)) : 0;
  const qbar = 0.5 * rho * tas * tas;
  const qS = qbar * spec.wingAreaM2;

  // Lift and drag from angle of attack; past the stall angle the wing lets go.
  const flapLift = 0.28 * flight.flaps;
  const alphaStall = aero.alphaStall - 0.02 * flight.flaps;
  let cl = aero.clAlpha * (alpha - aero.alpha0) + flapLift;
  let stallDrag = 0;
  const wasStalled = flight.stalled;
  flight.stalled = alpha > alphaStall && !flight.onGround;
  if (alpha > alphaStall) {
    const over = alpha - alphaStall;
    cl = (aero.clMax + flapLift) * Math.max(0.35, 1 - over * 2.4);
    stallDrag = 0.1 + over * 1.4;
  }
  cl = Math.max(cl, -0.9) * mods.liftMul;
  const cd = aero.cd0 + mods.dragAdd + 0.024 * flight.flaps + aero.k * cl * cl + stallDrag + 0.7 * beta * beta;
  if (flight.stalled && !wasStalled) events.push({ type: 'stall', kt: tas / KT });

  // Thrust: a propeller turns power into less pull the faster it goes.
  const burning = flight.engineOn && flight.fuelL > 0;
  const power = burning ? spec.powerKw * 1000 * Math.pow(flight.throttle, 1.25) * mods.powerMul * Math.sqrt(rho / 1.225) : 0;
  const thrust = Math.min((power * 0.78) / Math.max(tas, 20), (spec.powerKw * 1000 * 0.78) / 20);
  if (burning) {
    const flow = spec.burnLphCruise * mods.burnMul * (0.22 + 0.78 * Math.pow(flight.throttle, 1.5)) / 0.727;
    flight.fuelL = Math.max(0, flight.fuelL - ((flow + mods.fuelLeakLph) / 3600) * dt);
  }
  flight.rpm = burning ? 650 + 1950 * Math.pow(flight.throttle, 0.8) * (0.6 + 0.4 * mods.powerMul) : Math.min(900, tas * 9);

  if (tas > 0.5) WIND_DIR.copy(BODY).multiplyScalar(1 / tas);
  else WIND_DIR.set(0, 0, -1);
  LIFT_DIR.set(0, -WIND_DIR.z, WIND_DIR.y).normalize();
  FORCE.copy(LIFT_DIR).multiplyScalar(qS * cl);
  FORCE.addScaledVector(WIND_DIR, -qS * cd);
  FORCE.x += -0.9 * beta * qS;
  FORCE.z -= thrust;
  const gLoad = FORCE.y / (massKg * GRAVITY);
  FORCE.applyQuaternion(flight.quat);
  FORCE.y -= massKg * GRAVITY;

  // Rotation: the stick asks for a rate, the air decides how much of it the aircraft gets.
  const qRatio = qbar / aero.qCruise;
  const bite = qRatio / (0.32 + 0.68 * qRatio);
  const k = spec.cruiseKt * KT;
  const trimQ = 0.5 * rho * Math.max(flight.trimKt * KT, 0.6 * spec.stallKt * KT) ** 2;
  const alphaTrim = Math.min(aero.alpha0 + ((massKg * GRAVITY) / (trimQ * spec.wingAreaM2) - flapLift) / aero.clAlpha, alphaStall - 0.035);
  const toRad = Math.PI / 180;
  let wantPitch = stick.pitch * spec.pitchRateDps * toRad * bite * mods.pitchAuthMul + 2.4 * (alphaTrim - alpha) * bite;
  let wantRoll = stick.roll * spec.rollRateDps * toRad * bite * mods.rollAuthMul + mods.rollBias * 0.4 * bite - 0.9 * beta * bite;
  let wantYaw = stick.yaw * spec.yawRateDps * toRad * bite * mods.yawAuthMul + 2.6 * beta * bite - stick.roll * 0.05 * bite;
  if (flight.stalled) {
    wantPitch -= 0.55;
    wantRoll += (beta >= 0 ? -0.5 : 0.5) + mods.rollBias;
  }
  if (Math.abs(stick.pitch) > 0.05 && !flight.onGround) flight.trimKt += (tas / KT - flight.trimKt) * Math.min(1, dt / 1.6);
  flight.rates.pitch += (wantPitch - flight.rates.pitch) * (1 - Math.exp(-dt / 0.22));
  flight.rates.roll += (wantRoll - flight.rates.roll) * (1 - Math.exp(-dt / 0.16));
  flight.rates.yaw += (wantYaw - flight.rates.yaw) * (1 - Math.exp(-dt / 0.3));
  SPIN.set(flight.rates.pitch, -flight.rates.yaw, -flight.rates.roll);
  const angle = SPIN.length() * dt;
  if (angle > 1e-9) flight.quat.multiply(TURN.setFromAxisAngle(SPIN.normalize(), angle)).normalize();

  flight.vel.addScaledVector(FORCE, dt / massKg);
  flight.pos.addScaledVector(flight.vel, dt);

  // The ground: wheels, brakes and whatever surface is really there.
  const ground = env.groundAt(flight.pos.x, flight.pos.z);
  const wheelY = flight.pos.y - aero.gearHeightM;
  if (wheelY <= ground.heightM) {
    if (!flight.onGround) {
      const hit = classifyContact(flight, ground, env, tas);
      events.push(hit);
      if (hit.type === 'crash') {
        flight.crashed = true;
        flight.vel.set(0, 0, 0);
        flight.pos.y = ground.heightM + aero.gearHeightM * 0.6;
        refreshReadout(flight, AIR, alpha, beta, gLoad, ground.heightM);
        return events;
      }
      if (hit.sinkFpm > 260 && flight.vel.y < -1.2) {
        flight.vel.y = -flight.vel.y * 0.28;
        flight.bounces += 1;
        events.push({ type: 'bounce', sinkFpm: hit.sinkFpm });
      }
    }
    flight.onGround = true;
    flight.pos.y = ground.heightM + aero.gearHeightM;
    if (flight.vel.y < 0) flight.vel.y = 0;
    rollOnGround(flight, stick, ground, dt, tas);
    if (WRECKING_GROUND[ground.biome] && !ground.runwayId && flight.vel.length() > 6) {
      flight.crashed = true;
      events.push({ type: 'crash', cause: WRECKING_GROUND[ground.biome], kt: flight.vel.length() / KT, sinkFpm: 0, biome: ground.biome, x: flight.pos.x, z: flight.pos.z, rollDeg: 0, pitchDeg: 0, runwayId: null });
      flight.vel.set(0, 0, 0);
    }
  } else if (flight.onGround && wheelY > ground.heightM + 0.35) {
    flight.onGround = false;
    flight.airborneSec = 0;
    events.push({ type: 'liftoff', kt: tas / KT });
  }
  if (!flight.onGround) flight.airborneSec += dt;
  refreshReadout(flight, AIR, alpha, beta, gLoad, ground.heightM);
  flight.read.surface = ground.surface ?? ground.biome;
  flight.read.runwayId = ground.runwayId ?? null;
  void k;
  return events;
}

/** Changes to handling that damage and refits apply; 1 and 0 leave the aircraft as built. */
export function neutralMods() {
  return { powerMul: 1, liftMul: 1, dragAdd: 0, rollBias: 0, pitchAuthMul: 1, rollAuthMul: 1, yawAuthMul: 1, fuelLeakLph: 0, brakeMul: 1, burnMul: 1, asiErrorKt: 0, visibility: 1, vibration: 0, flapsJam: false };
}

/** Aerodynamic constants worked out from the numbers on an aircraft's spec sheet. */
export function aeroFromSpec(spec) {
  const refMass = spec.emptyKg + spec.payloadKg * 0.5 + spec.maxFuelL * FUEL_KG_PER_L * 0.6;
  const stall = spec.stallKt * KT;
  const cruise = spec.cruiseKt * KT;
  const clMax = clamp((2 * refMass * GRAVITY) / (1.225 * spec.wingAreaM2 * stall * stall), 1.25, 2.1);
  const clAlpha = 4.9;
  const alpha0 = -0.035;
  const aspect = (spec.spanM * spec.spanM) / spec.wingAreaM2;
  const k = 1 / (Math.PI * aspect * 0.74);
  const qCruise = 0.5 * 1.225 * cruise * cruise;
  const clCruise = (refMass * GRAVITY) / (qCruise * spec.wingAreaM2);
  const cruiseThrust = (spec.powerKw * 1000 * Math.pow(0.75, 1.25) * 0.78) / cruise;
  const cd0 = Math.max(0.022, cruiseThrust / (qCruise * spec.wingAreaM2) - k * clCruise * clCruise);
  return { clMax, clAlpha, alpha0, alphaStall: alpha0 + clMax / clAlpha, k, cd0, qCruise, gearHeightM: 1.25 + spec.lengthM * 0.03 };
}

function classifyContact(flight, ground, env, tas) {
  const eps = 6;
  const hx = env.groundAt(flight.pos.x + eps, flight.pos.z).heightM - env.groundAt(flight.pos.x - eps, flight.pos.z).heightM;
  const hz = env.groundAt(flight.pos.x, flight.pos.z + eps).heightM - env.groundAt(flight.pos.x, flight.pos.z - eps).heightM;
  NORMAL.set(-hx / (2 * eps), 1, -hz / (2 * eps)).normalize();
  const into = -flight.vel.dot(NORMAL);
  const sinkFpm = (Math.max(0, into) / FT) * 60;
  const groundKt = Math.hypot(flight.vel.x, flight.vel.z) / KT;
  const { rollDeg, pitchDeg } = attitudeOf(flight.quat);
  const base = { sinkFpm, kt: groundKt, airKt: tas / KT, rollDeg, pitchDeg, biome: ground.biome, surface: ground.surface ?? ground.biome, runwayId: ground.runwayId ?? null, x: flight.pos.x, z: flight.pos.z, slopeDeg: (Math.acos(NORMAL.y) * 180) / Math.PI };
  let cause = null;
  if (ground.water) cause = 'ditched';
  else if (WRECKING_GROUND[ground.biome] && !ground.runwayId) cause = WRECKING_GROUND[ground.biome];
  else if (sinkFpm > flight.spec.gearStrengthFpm * 1.7) cause = 'hard-impact';
  else if (Math.abs(rollDeg) > 24) cause = 'wingtip-strike';
  else if (pitchDeg < -10) cause = 'nose-first';
  else if (base.slopeDeg > 24 && groundKt > 30) cause = 'hillside';
  return cause ? { type: 'crash', cause, ...base } : { type: 'touchdown', ...base };
}

function rollOnGround(flight, stick, ground, dt, tas) {
  const { rollDeg, pitchDeg, headingDeg } = attitudeOf(flight.quat);
  const speed = Math.hypot(flight.vel.x, flight.vel.z);
  const mu = (ROLLING_DRAG[ground.surface ?? ground.biome] ?? 0.1) + stick.brake * 0.38 * flight.mods.brakeMul * (ground.surface === 'grass' || ground.surface === 'sand' ? 0.7 : 1);
  if (speed > 0.05) {
    const slow = Math.min(speed, mu * GRAVITY * dt);
    flight.vel.x -= (flight.vel.x / speed) * slow;
    flight.vel.z -= (flight.vel.z / speed) * slow;
  } else if (flight.throttle < 0.08) {
    flight.vel.x = 0;
    flight.vel.z = 0;
  }
  // Tyres grip sideways: the aircraft goes where it points.
  const head = (headingDeg * Math.PI) / 180;
  const fx = Math.sin(head);
  const fz = -Math.cos(head);
  const forwardSpeed = flight.vel.x * fx + flight.vel.z * fz;
  const sideX = flight.vel.x - fx * forwardSpeed;
  const sideZ = flight.vel.z - fz * forwardSpeed;
  const grip = Math.exp(-dt * 6);
  flight.vel.x = fx * forwardSpeed + sideX * grip;
  flight.vel.z = fz * forwardSpeed + sideZ * grip;
  const steer = stick.yaw * (26 + 30 * Math.min(1, tas / 20)) * dt;
  const rotate = clamp(pitchDeg + (stick.pitch * 16 * Math.min(1, tas / (flight.spec.stallKt * KT * 0.8)) - (pitchDeg - 2.5) * 1.6) * dt, -1, 15);
  EULER.set((rotate * Math.PI) / 180, (-(headingDeg + steer) * Math.PI) / 180, (-rollDeg * Math.exp(-dt * 5) * Math.PI) / 180, 'YXZ');
  flight.quat.setFromEuler(EULER);
  flight.rates.pitch *= 0.8;
  flight.rates.roll *= 0.6;
  flight.rates.yaw *= 0.8;
}

function refreshReadout(flight, air, alpha, beta, gLoad, groundM) {
  const { rollDeg, pitchDeg, headingDeg } = attitudeOf(flight.quat);
  const tasKt = air.length() / KT;
  const read = flight.read;
  read.kt = Math.max(0, tasKt + flight.mods.asiErrorKt * Math.min(1, tasKt / 40));
  read.trueKt = tasKt;
  read.groundKt = Math.hypot(flight.vel.x, flight.vel.z) / KT;
  read.altFt = flight.pos.y / FT;
  read.aglFt = Math.max(0, (flight.pos.y - flight.aero.gearHeightM - groundM) / FT);
  read.vsFpm = (flight.vel.y / FT) * 60;
  read.headingDeg = headingDeg;
  read.pitchDeg = pitchDeg;
  read.rollDeg = rollDeg;
  read.aoaDeg = (alpha * 180) / Math.PI;
  read.slipDeg = (beta * 180) / Math.PI;
  read.g = flight.onGround ? 1 : gLoad;
  read.turnRateDps = (flight.rates.yaw * 180) / Math.PI + ((Math.tan((rollDeg * Math.PI) / 180) * GRAVITY) / Math.max(air.length(), 15)) * (180 / Math.PI) * 0.5;
  read.stallMarginKt = tasKt - flight.spec.stallKt;
  read.rpm = flight.rpm ?? 0;
}

/** Heading (0 north, 90 east), pitch (nose up positive) and roll (right wing down positive) in degrees. */
export function attitudeOf(quat) {
  EULER_OUT.setFromQuaternion(quat, 'YXZ');
  let headingDeg = (-EULER_OUT.y * 180) / Math.PI;
  headingDeg = ((headingDeg % 360) + 360) % 360;
  return { headingDeg, pitchDeg: (EULER_OUT.x * 180) / Math.PI, rollDeg: (-EULER_OUT.z * 180) / Math.PI };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

const AIR = new THREE.Vector3();
const BODY = new THREE.Vector3();
const WIND_DIR = new THREE.Vector3();
const LIFT_DIR = new THREE.Vector3();
const FORCE = new THREE.Vector3();
const SPIN = new THREE.Vector3();
const NORMAL = new THREE.Vector3();
const INVERSE = new THREE.Quaternion();
const TURN = new THREE.Quaternion();
const EULER = new THREE.Euler();
const EULER_OUT = new THREE.Euler();
