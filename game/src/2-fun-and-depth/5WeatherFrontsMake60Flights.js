// Weather fronts: the same sortie, flown in different air. Before take-off the pilot picks the weather
// the island is having: Settled Air flies the wind in the brief and nothing else, while the harder
// fronts strengthen it, swing it across the strips, blow in gusts on a rhythm you can learn, and sink
// the aircraft under squall cells. A harder front pays more. Every gust comes from the clock, not from
// dice, so the same second of the same sortie always blows the same way. Imports nothing.

export const FRONT_RULES = { maxKt: 45, ktToMs: 0.514444, fpmPerMs: 196.85, swingPerGustKt: 1.5, maxSwingDeg: 25 };

const CALM = { id: 'settled-air', name: 'Settled Air', windKtAdd: 0, windKtMul: 1, veerDeg: 0, gustKt: 0, gustPeriodSec: 0, downdraftMs: 0, payMul: 1 };

/** Start a front over a sortie's written wind ({ fromDeg, kt }); ktToMs is the flight model's knot. */
export function startWeatherFront(front, sortieWind, ktToMs = FRONT_RULES.ktToMs) {
  const f = front ?? CALM;
  const baseFromDeg = sortieWind?.fromDeg ?? 0;
  const baseKt = sortieWind?.kt ?? 0;
  const still = isStillFront(f);
  const fromDeg = still ? baseFromDeg : wrapDeg((f.fromDeg ?? baseFromDeg) + (f.veerDeg ?? 0));
  const steadyKt = still ? baseKt : clamp(baseKt * (f.windKtMul ?? 1) + (f.windKtAdd ?? 0), 0, FRONT_RULES.maxKt);
  const gustKt = still ? 0 : clamp(f.gustKt ?? 0, 0, FRONT_RULES.maxKt - steadyKt);
  const state = {
    front: f, id: f.id, name: f.name, payMul: f.payMul ?? 1, still, ktToMs,
    baseFromDeg, baseKt, fromDeg, steadyKt, gustKt,
    gustPeriodSec: Math.max(0, f.gustPeriodSec ?? 0),
    swingDeg: Math.min(FRONT_RULES.maxSwingDeg, gustKt * FRONT_RULES.swingPerGustKt),
    downdraftMs: still ? 0 : Math.max(0, f.downdraftMs ?? 0),
    timeSec: 0, gustLevel: 0, nowFromDeg: fromDeg, nowKt: steadyKt, sinkMs: 0,
    wind: { x: 0, y: 0, z: 0 },
  };
  if (still) {
    // The written wind, built with the very expression the runner always used, so nothing moves a bit.
    const windRad = (baseFromDeg * Math.PI) / 180;
    const windMs = baseKt * ktToMs;
    state.wind.x = -Math.sin(windRad) * windMs;
    state.wind.z = Math.cos(windRad) * windMs;
  } else {
    blowWeatherFront(state, 0);
  }
  return state;
}

/** Move the front to a time in the sortie and write the wind (m/s, the air's own velocity) into out. */
export function blowWeatherFront(state, timeSec, out) {
  state.timeSec = timeSec;
  if (!state.still) {
    const level = gustLevel(timeSec, state.gustPeriodSec);
    const swing = state.gustPeriodSec > 0 ? Math.sin((2 * Math.PI * timeSec) / (state.gustPeriodSec * 1.7)) : 0;
    state.gustLevel = level;
    state.nowFromDeg = wrapDeg(state.fromDeg + state.swingDeg * swing);
    state.nowKt = state.steadyKt + state.gustKt * level;
    state.sinkMs = state.downdraftMs * level;
    const rad = (state.nowFromDeg * Math.PI) / 180;
    const ms = state.nowKt * state.ktToMs;
    state.wind.x = -Math.sin(rad) * ms;
    state.wind.y = -state.sinkMs;
    state.wind.z = Math.cos(rad) * ms;
  }
  if (out) {
    out.x = state.wind.x;
    out.y = state.wind.y;
    out.z = state.wind.z;
  }
  return state.wind;
}

/** How strong the gust is at a time, 0 (lull) to 1 (peak): a sharp peak once a period, a ripple on top. */
export function gustLevel(timeSec, periodSec) {
  if (!(periodSec > 0)) return 0;
  const phase = timeSec / periodSec;
  const swell = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
  const ripple = 0.5 - 0.5 * Math.cos(2 * Math.PI * phase * 2.618 + 0.9);
  return clamp(0.75 * swell * swell * swell + 0.25 * ripple * swell, 0, 1);
}

/** The front as a pilot reads it: wind now, gusts, sink, and the cross and head wind on a runway heading. */
export function readWeatherFront(state, runwayHeadingDeg = null) {
  const read = {
    frontId: state.id,
    frontName: state.name,
    payMul: state.payMul,
    fromDeg: Math.round(state.nowFromDeg) % 360,
    kt: state.nowKt,
    steadyKt: state.steadyKt,
    gustKt: state.nowKt - state.steadyKt,
    gustPeakKt: state.steadyKt + state.gustKt,
    gustLevel: state.gustLevel,
    gustPeriodSec: state.gustPeriodSec,
    sinkFpm: state.sinkMs * FRONT_RULES.fpmPerMs,
    runwayHeadingDeg: Number.isFinite(runwayHeadingDeg) ? runwayHeadingDeg : null,
    headwindKt: 0,
    crosswindKt: 0,
    crossFrom: '',
    line: '',
  };
  if (read.runwayHeadingDeg !== null) {
    const off = ((state.nowFromDeg - runwayHeadingDeg) * Math.PI) / 180;
    read.headwindKt = state.nowKt * Math.cos(off);
    read.crosswindKt = state.nowKt * Math.sin(off);
    read.crossFrom = Math.abs(read.crosswindKt) < 0.5 ? '' : read.crosswindKt > 0 ? 'RIGHT' : 'LEFT';
  }
  read.line = windLine(state);
  return read;
}

/** The wind in one short line, e.g. '245\u00b0 / 18 KT G30': what the briefing and the HUD print. */
export function windLine(state) {
  const deg = String(Math.round(state.fromDeg) % 360).padStart(3, '0');
  const gust = state.gustKt >= 1 ? ` G${Math.round(state.steadyKt + state.gustKt)}` : '';
  const sink = state.downdraftMs > 0 ? ` \u2193${Math.round(state.downdraftMs * FRONT_RULES.fpmPerMs)} FPM` : '';
  return `${deg}\u00b0 / ${Math.round(state.steadyKt)} KT${gust}${sink}`;
}

/** What the front adds to a finished sortie's pay: { bonusKr, note }, or null under a still front. */
export function frontPayBonus(state, payKr) {
  if (!(state.payMul > 1) || !Number.isFinite(payKr)) return null;
  const bonusKr = Math.round(payKr * (state.payMul - 1));
  return { bonusKr, note: `${String(state.name).toUpperCase()} x${state.payMul.toFixed(2)}: +${bonusKr} KR` };
}

/** True when a front changes nothing: no extra wind, no veer, no gusts, no sink. */
export function isStillFront(front) {
  return !front || ((front.windKtAdd ?? 0) === 0 && (front.windKtMul ?? 1) === 1 && (front.veerDeg ?? 0) === 0 &&
    front.fromDeg === undefined && (front.gustKt ?? 0) === 0 && (front.downdraftMs ?? 0) === 0);
}

function wrapDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
