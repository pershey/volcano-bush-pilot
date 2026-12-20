// Turn discipline. A turn is balanced when the ball stays in the middle: enough rudder to match the
// bank, not so much bank that the nose drops, never so tight that the wing stalls. Balanced turning
// builds a streak and a pay multiplier; a skid, a slip, an over-bank or a stall in the turn ends it.
// The record also works out the radius the aircraft is really turning, which is what decides whether
// it makes the gate or the runway. Imports nothing.

export const TURN_RULES = { turningBankDeg: 8, ballLimitDeg: 4.5, skidLimitDeg: 8, overBankDeg: 52, maxG: 2.4, streakPerStep: 12, maxMultiplier: 5 };

/** A fresh discipline record for one sortie. */
export function createTurnDiscipline() {
  return { turningSec: 0, balancedSec: 0, coordinatedPct: 100, streakSec: 0, bestStreakSec: 0, multiplier: 1, radiusM: Infinity, breaks: 0, note: 'WINGS LEVEL', grade: 'good', ball: 0 };
}

/** Judge this frame's turn: is the ball centred, is the bank sane, and how wide is the turn. */
export function judgeTurnDiscipline(state, flight, dt) {
  const { rollDeg, slipDeg, g, trueKt } = flight.read;
  const bank = Math.abs(rollDeg);
  const speed = Math.max((trueKt ?? 0) * 0.514444, 1);
  state.ball = clamp(slipDeg / TURN_RULES.skidLimitDeg, -1, 1);
  state.radiusM = bank > 2 ? (speed * speed) / (9.81 * Math.tan((bank * Math.PI) / 180)) : Infinity;
  if (flight.onGround) {
    state.note = 'ON THE GROUND';
    state.grade = 'good';
    return state;
  }
  const turning = bank >= TURN_RULES.turningBankDeg;
  const skidding = Math.abs(slipDeg) > TURN_RULES.skidLimitDeg;
  const offBall = Math.abs(slipDeg) > TURN_RULES.ballLimitDeg;
  const overBanked = bank > TURN_RULES.overBankDeg;
  const overLoaded = g > TURN_RULES.maxG;
  if (flight.stalled || skidding || overBanked || overLoaded) {
    if (state.streakSec > 1) state.breaks += 1;
    state.streakSec = 0;
    state.grade = 'bad';
    state.note = flight.stalled ? 'STALLED IN THE TURN' : overBanked ? `OVER-BANKED ${Math.round(bank)}\u00b0` : overLoaded ? `PULLING ${g.toFixed(1)} G` : `SKIDDING: ${rudderWord(slipDeg)} RUDDER`;
  } else if (turning) {
    state.turningSec += dt;
    if (!offBall) {
      state.balancedSec += dt;
      state.streakSec += dt;
      state.grade = 'good';
      state.note = `BALANCED TURN ${Math.round(bank)}\u00b0`;
    } else {
      state.grade = 'warn';
      state.note = `BALL OFF: ${rudderWord(slipDeg)} RUDDER`;
    }
  } else {
    state.grade = 'good';
    state.note = 'WINGS LEVEL';
  }
  if (turning && (flight.stalled || skidding || overBanked || overLoaded)) state.turningSec += dt;
  state.bestStreakSec = Math.max(state.bestStreakSec, state.streakSec);
  state.multiplier = Math.min(TURN_RULES.maxMultiplier, 1 + Math.floor(state.streakSec / TURN_RULES.streakPerStep));
  state.coordinatedPct = state.turningSec > 0 ? Math.round((state.balancedSec / state.turningSec) * 100) : 100;
  return state;
}

/** The bank that gives a three-degree-a-second turn at this speed: the turn the gates are spaced for. */
export function standardRateBankDeg(trueKt) {
  const speed = trueKt * 0.514444;
  return (Math.atan((speed * (3 * Math.PI / 180)) / 9.81) * 180) / Math.PI;
}

/** Can the aircraft turn inside a given radius without breaking discipline at this speed? */
export function canMakeTurn(trueKt, radiusM) {
  const speed = trueKt * 0.514444;
  const bankNeeded = (Math.atan((speed * speed) / (9.81 * Math.max(radiusM, 1))) * 180) / Math.PI;
  return { bankNeededDeg: bankNeeded, ok: bankNeeded <= TURN_RULES.overBankDeg - 7 };
}

/** One multiplier for pay from both disciplines: the better streak carries, the worse one cannot hide. */
export function disciplineMultiplier(throttleState, turnState) {
  return Math.max(1, Math.min(throttleState.multiplier, turnState.multiplier + 1), Math.min(turnState.multiplier, throttleState.multiplier + 1));
}

function rudderWord(slipDeg) {
  // The relative wind is on the right cheek when slip is positive: step on the ball, right rudder.
  return slipDeg > 0 ? 'RIGHT' : 'LEFT';
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
