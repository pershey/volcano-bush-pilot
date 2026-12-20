// Refit workshop: turns an aircraft plus its fitted refits into the spec sheet the flight model flies,
// the handling traits the run reads (ash resistance, brakes, extra instruments), and the short lines
// the hangar prints beside each refit. Refit `modify` keys are the ones listed under Refits in
// docs/content-format.md; unknown keys are ignored.

// key -> [spec field, how it applies]
const SPEC_KEYS = {
  powerMul: ['powerKw', 'mul'],
  emptyKgAdd: ['emptyKg', 'add'],
  maxFuelLAdd: ['maxFuelL', 'add'],
  stallKtAdd: ['stallKt', 'add'],
  rollRateMul: ['rollRateDps', 'mul'],
  pitchRateMul: ['pitchRateDps', 'mul'],
  gearStrengthMul: ['gearStrengthFpm', 'mul'],
  payloadKgAdd: ['payloadKg', 'add'],
  burnMul: ['burnLphCruise', 'mul'],
};

// key -> [label, kind]; 'pct' prints the multiplier as a signed percent, 'num' prints the signed amount.
const LINES = {
  powerMul: ['POWER', 'pct'],
  emptyKgAdd: ['KG', 'num'],
  maxFuelLAdd: ['L FUEL', 'num'],
  dragMul: ['DRAG', 'pct'],
  liftMul: ['LIFT', 'pct'],
  stallKtAdd: ['KT STALL', 'num'],
  rollRateMul: ['ROLL RATE', 'pct'],
  pitchRateMul: ['PITCH RATE', 'pct'],
  brakeMul: ['BRAKING', 'pct'],
  ashResist: ['ASH WEAR', 'resist'],
  gearStrengthMul: ['GEAR STRENGTH', 'pct'],
  payloadKgAdd: ['KG PAYLOAD', 'num'],
  burnMul: ['FUEL BURN', 'pct'],
  pitotHeat: ['HEATED PITOT', 'flag'],
  radarAltimeter: ['RADAR ALTIMETER', 'flag'],
  rangeRing: ['FUEL RANGE RING', 'flag'],
};

function signed(n) {
  return `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n)}`;
}

/** The aircraft's specs with every fitted refit's modify applied (a new object; content is untouched). */
export function resolveSpec(aircraft, refits) {
  const spec = { ...(aircraft?.specs ?? {}) };
  for (const refit of refits ?? []) {
    for (const [key, value] of Object.entries(refit.modify ?? {})) {
      const rule = SPEC_KEYS[key];
      if (!rule || !Number.isFinite(value) || !Number.isFinite(spec[rule[0]])) continue;
      spec[rule[0]] = rule[1] === 'mul' ? spec[rule[0]] * value : spec[rule[0]] + value;
    }
  }
  for (const field of ['powerKw', 'emptyKg', 'maxFuelL', 'payloadKg', 'gearStrengthFpm']) {
    if (Number.isFinite(spec[field])) spec[field] = Math.round(spec[field] * 10) / 10;
  }
  return spec;
}

/** Handling traits from fitted refits that are not spec-sheet numbers; neutral values when none apply. */
export function refitTraits(refits) {
  const traits = { ashResist: 0, brakeMul: 1, dragMul: 1, liftMul: 1, pitotHeat: false, radarAltimeter: false, rangeRing: false };
  for (const refit of refits ?? []) {
    const m = refit.modify ?? {};
    // Two resistances stack the way two filters would: each lets through a share of what reaches it.
    if (Number.isFinite(m.ashResist)) traits.ashResist = 1 - (1 - traits.ashResist) * (1 - m.ashResist);
    if (Number.isFinite(m.brakeMul)) traits.brakeMul *= m.brakeMul;
    if (Number.isFinite(m.dragMul)) traits.dragMul *= m.dragMul;
    if (Number.isFinite(m.liftMul)) traits.liftMul *= m.liftMul;
    if (m.pitotHeat === true) traits.pitotHeat = true;
    if (m.radarAltimeter === true) traits.radarAltimeter = true;
    if (m.rangeRing === true) traits.rangeRing = true;
  }
  return traits;
}

/** Short capitalised lines for one refit's modify, e.g. ['+12% POWER', '-9 KG']. */
export function describeModify(refit) {
  const out = [];
  for (const [key, value] of Object.entries(refit?.modify ?? {})) {
    const line = LINES[key];
    if (!line) continue;
    const [label, kind] = line;
    if (kind === 'flag') {
      if (value === true) out.push(label);
    } else if (kind === 'pct' && Number.isFinite(value)) {
      out.push(`${signed(Math.round((value - 1) * 100))}% ${label}`);
    } else if (kind === 'resist' && Number.isFinite(value)) {
      out.push(`-${Math.round(value * 100)}% ${label}`);
    } else if (kind === 'num' && Number.isFinite(value)) {
      out.push(`${signed(value)} ${label}`);
    }
  }
  return out;
}
