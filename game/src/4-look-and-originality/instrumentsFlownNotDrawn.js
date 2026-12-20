// Instruments flown, not drawn: every needle on the panel is a small spring and damper chasing the real
// flight state, the way a mechanical gauge does. The airspeed lags a beat, the altimeter rolls smoothly,
// the vertical speed trails by about a second, the compass card swings past and settles, the ball rides
// the slip, the tachometer shivers with a rough engine and the fuel gauge sloshes in a hard turn.
// The HUD numbers and the panel needles are both drawn from the readings returned here. Imports nothing.

/** Advance every needle one frame toward the aircraft's true state and return what the panel shows. */
export function flyInstruments(state, flight, extras = {}, dt = 1 / 60) {
  const read = flight.read ?? {};
  const spec = state.spec;
  const step = Math.min(Math.max(dt, 0), 0.1);
  state.timeSec += step;

  const asiError = extras.asiErrorKt ?? null;
  const indicatedKt = asiError === null ? read.kt ?? 0 : Math.max(0, (read.trueKt ?? read.kt ?? 0) + asiError * Math.min(1, (read.trueKt ?? 0) / 40));
  const fuelL = extras.fuelL ?? flight.fuelL ?? 0;
  const turnRate = read.turnRateDps ?? 0;
  const rollDeg = read.rollDeg ?? 0;
  const vibration = Math.max(extras.vibration ?? 0, flight.mods?.vibration ?? 0);

  const n = state.needles;
  if (!state.primed) {
    prime(n.airspeed, indicatedKt);
    prime(n.altitude, read.altFt ?? 0);
    prime(n.agl, read.aglFt ?? 0);
    prime(n.heading, read.headingDeg ?? 0);
    prime(n.pitch, read.pitchDeg ?? 0);
    prime(n.roll, rollDeg);
    prime(n.vertical, read.vsFpm ?? 0);
    prime(n.rpm, read.rpm ?? flight.rpm ?? 0);
    prime(n.fuel, fuelL);
    prime(n.turn, turnRate);
    prime(n.ball, 0);
    state.primed = true;
  }

  // Each gauge has its own character: a stiff, well damped needle reads fast; a soft one lags or overshoots.
  chase(n.airspeed, indicatedKt, 1.5, 0.85, step);
  chase(n.altitude, read.altFt ?? 0, 0.9, 1, step);
  chase(n.agl, read.aglFt ?? 0, 3, 1, step);
  const heading = read.headingDeg ?? 0;
  chase(n.heading, n.heading.x + wrap180(heading - n.heading.x), 0.6, 0.32, step);
  n.heading.x = ((n.heading.x % 360) + 360) % 360;
  chase(n.pitch, read.pitchDeg ?? 0, 4, 0.9, step);
  chase(n.roll, rollDeg, 4, 0.9, step);
  chase(n.vertical, read.vsFpm ?? 0, 0.28, 1, step);
  chase(n.turn, turnRate, 1.5, 0.8, step);
  const slipTarget = clamp((read.slipDeg ?? 0) / 9, -1, 1);
  chase(n.ball, slipTarget, 1.2, 0.45, step);
  n.ball.x = clamp(n.ball.x, -1, 1);

  // A rough engine shakes the tachometer needle; a smooth one only hums.
  const shiver = vibration * 140 * (Math.sin(state.timeSec * 47) * 0.6 + Math.sin(state.timeSec * 83 + 1.3) * 0.4) + 6 * Math.sin(state.timeSec * 31);
  const rpmTarget = read.rpm ?? flight.rpm ?? 0;
  chase(n.rpm, rpmTarget + (rpmTarget > 100 ? shiver : 0), 6, 0.55, step);

  // Fuel sloshes to the outboard end of the tank in a bank and in a turn, then settles back.
  const slosh = (Math.abs(rollDeg) / 60 + Math.abs(turnRate) / 9) * Math.max(4, fuelL * 0.05);
  const wobble = Math.sin(state.timeSec * 2.3) * slosh * 0.6;
  chase(n.fuel, fuelL - slosh * 0.5 + wobble, 0.5, 0.3, step);

  const maxFuelL = extras.maxFuelL ?? spec.maxFuelL ?? 200;
  const reserveL = extras.reserveL ?? maxFuelL * 0.15;
  const stallKt = spec.stallKt ?? 50;
  const vneKt = spec.vneKt ?? 180;
  const airborne = !flight.onGround && (read.aglFt ?? 0) > 15;
  const airspeedKt = Math.max(0, n.airspeed.x);

  return {
    airspeedKt,
    altitudeFt: n.altitude.x,
    aglFt: Math.max(0, n.agl.x),
    headingDeg: n.heading.x,
    pitchDeg: n.pitch.x,
    rollDeg: n.roll.x,
    verticalFpm: n.vertical.x,
    rpm: Math.max(0, n.rpm.x),
    fuelL: clamp(n.fuel.x, 0, maxFuelL),
    slipBall: n.ball.x,
    turnRateDps: n.turn.x,
    stallKt,
    cruiseKt: spec.cruiseKt ?? 110,
    vneKt,
    maxFuelL,
    reserveL,
    flaps: flight.flaps ?? 0,
    throttle: flight.throttle ?? 0,
    targetBearingDeg: extras.targetBearingDeg ?? null,
    warn: {
      stall: Boolean(flight.stalled) || (airborne && airspeedKt < stallKt * 1.08),
      overspeed: airspeedKt > vneKt,
      lowFuel: fuelL <= reserveL,
      ash: Boolean(extras.ashInside),
    },
  };
}

/** A fresh set of needles for one aircraft spec (stallKt, cruiseKt, vneKt, maxFuelL are read from it). */
export function createFlownInstruments(spec = {}) {
  const needle = () => ({ x: 0, v: 0 });
  return {
    spec,
    primed: false,
    timeSec: 0,
    needles: {
      airspeed: needle(),
      altitude: needle(),
      agl: needle(),
      heading: needle(),
      pitch: needle(),
      roll: needle(),
      vertical: needle(),
      rpm: needle(),
      fuel: needle(),
      turn: needle(),
      ball: needle(),
    },
  };
}

// A second-order needle: natural frequency in hertz, damping ratio (1 = no overshoot, below 1 swings past).
function chase(needle, target, hz, damping, dt) {
  const w = 2 * Math.PI * hz;
  const steps = Math.max(1, Math.ceil(dt / (0.25 / w)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    const accel = w * w * (target - needle.x) - 2 * damping * w * needle.v;
    needle.v += accel * h;
    needle.x += needle.v * h;
  }
}

function prime(needle, value) {
  needle.x = value;
  needle.v = 0;
}

function wrap180(deg) {
  return ((((deg + 180) % 360) + 360) % 360) - 180;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
