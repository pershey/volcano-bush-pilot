// Throttle discipline. The engine on a relief hauler rewards a steady hand: move the lever smoothly and
// the streak builds a pay multiplier; slam it and the streak is gone; leave it against the stop and the
// engine heats until something gives. The same numbers tell the pilot what power the phase of flight
// wants, so the throttle is a decision and not a volume knob. Imports nothing.

export const THROTTLE_RULES = { slamPerSec: 0.42, firewall: 0.96, firewallGraceSec: 10, streakPerStep: 15, maxMultiplier: 5 };

/** A fresh discipline record for one sortie. */
export function createThrottleDiscipline() {
  return { lastThrottle: null, rate: 0, smoothSec: 0, judgedSec: 0, smoothPct: 100, streakSec: 0, bestStreakSec: 0, multiplier: 1, firewalledSec: 0, heat: 0, slams: 0, note: 'SMOOTH POWER', grade: 'good' };
}

/** Judge this frame's throttle handling and update the streak, the multiplier and the engine heat. */
export function judgeThrottleDiscipline(state, stick, flight, dt) {
  const throttle = stick.throttle;
  if (state.lastThrottle === null) state.lastThrottle = throttle;
  const instant = Math.abs(throttle - state.lastThrottle) / Math.max(dt, 1e-4);
  state.rate += (instant - state.rate) * Math.min(1, dt * 6);
  state.lastThrottle = throttle;
  const running = flight.engineOn && flight.fuelL > 0;
  const firewalled = running && throttle >= THROTTLE_RULES.firewall && !flight.onGround;
  state.firewalledSec = firewalled ? state.firewalledSec + dt : Math.max(0, state.firewalledSec - dt * 2);
  state.heat = clamp01(state.heat + (firewalled ? dt / 40 : -dt / 25));
  const slammed = state.rate > THROTTLE_RULES.slamPerSec;
  const cooking = state.firewalledSec > THROTTLE_RULES.firewallGraceSec;
  if (!flight.onGround || flight.read.groundKt > 5) {
    state.judgedSec += dt;
    if (!slammed && !cooking) state.smoothSec += dt;
  }
  if (slammed) {
    if (state.streakSec > 1) state.slams += 1;
    state.streakSec = 0;
    state.note = 'THROTTLE SLAM';
    state.grade = 'bad';
  } else if (cooking) {
    state.streakSec = Math.max(0, state.streakSec - dt * 3);
    state.note = `FIREWALLED ${Math.round(state.firewalledSec)} S`;
    state.grade = 'warn';
  } else if (running) {
    state.streakSec += dt;
    state.note = 'SMOOTH POWER';
    state.grade = 'good';
  } else {
    state.note = 'ENGINE OUT';
    state.grade = 'warn';
  }
  state.bestStreakSec = Math.max(state.bestStreakSec, state.streakSec);
  state.multiplier = Math.min(THROTTLE_RULES.maxMultiplier, 1 + Math.floor(state.streakSec / THROTTLE_RULES.streakPerStep));
  state.smoothPct = state.judgedSec > 0 ? Math.round((state.smoothSec / state.judgedSec) * 100) : 100;
  return state;
}

/** The power this phase of flight wants, as a percentage and a word the HUD can show beside the lever. */
export function throttleForPhase(flight, phase) {
  const stall = flight.spec.stallKt;
  const kt = flight.read.kt;
  if (phase === 'takeoff') return { pct: 100, word: 'FULL FOR TAKE-OFF' };
  if (phase === 'climb') return { pct: 90, word: 'CLIMB POWER' };
  if (phase === 'approach') {
    const target = stall * 1.3;
    const pct = Math.round(clamp01(0.32 + (target - kt) * 0.02) * 100);
    return { pct, word: kt > target + 6 ? 'EASE OFF: FAST' : kt < target - 5 ? 'ADD POWER: SLOW' : 'ON SPEED' };
  }
  if (phase === 'ash') return { pct: 70, word: 'HOLD 70% IN THE ASH' };
  return { pct: 75, word: 'CRUISE POWER' };
}

/** Seconds of smooth throttle still needed for the next multiplier step, for the HUD's streak bar. */
export function secondsToNextMultiplier(state) {
  if (state.multiplier >= THROTTLE_RULES.maxMultiplier) return 0;
  return THROTTLE_RULES.streakPerStep - (state.streakSec % THROTTLE_RULES.streakPerStep);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
