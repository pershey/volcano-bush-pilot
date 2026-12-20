// Damage that changes handling. Each failure in the game names the part it hurts, what sets it off and
// what the pilot then feels. This file watches the real flight for those triggers (seconds in the ash,
// over-speed, over-g, a hard landing, a firewalled engine, low fuel in a steep bank, rolling off the
// strip, heat near the crater), takes health off the part, and turns the active failures into changes
// to the flight model: less power, a wing that drops, a rudder that only half answers, an airspeed
// indicator that lies. Every failure is a new aircraft to fly home. Imports nothing.

export const AIRFRAME_PARTS = ['engine', 'left-wing', 'right-wing', 'elevator', 'rudder', 'gear', 'pitot', 'windscreen', 'fuel-tank', 'flaps'];

/** A healthy aircraft and the list of failures that could strike it; traits are what refits protect. */
export function createDamage(failures, traits = {}) {
  const parts = {};
  for (const part of AIRFRAME_PARTS) parts[part] = { part, health: 1, failures: [] };
  return { failures, traits, parts, active: [], timers: {}, struckIds: [], takenPct: 0 };
}

/** Watch this frame for every failure's trigger; returns the failures that struck just now. */
export function watchDamageThatChangesHandling(damage, flight, ctx, dt) {
  const struck = [];
  for (const failure of damage.failures) {
    if (damage.struckIds.includes(failure.id)) continue;
    if (triggerMet(damage, failure, flight, ctx, dt)) {
      strikeFailure(damage, failure);
      struck.push(failure);
    }
  }
  if (struck.length > 0) applyDamageToHandling(damage, flight);
  return struck;
}

/** Make a failure happen now: the part loses health and the failure joins the active list. */
export function strikeFailure(damage, failure) {
  if (damage.struckIds.includes(failure.id)) return false;
  damage.struckIds.push(failure.id);
  const part = damage.parts[failure.part] ?? (damage.parts[failure.part] = { part: failure.part, health: 1, failures: [] });
  part.health = Math.max(0, part.health - failure.damage);
  part.failures.push(failure);
  damage.active.push(failure);
  const lost = AIRFRAME_PARTS.reduce((sum, name) => sum + (1 - damage.parts[name].health), 0);
  damage.takenPct = Math.round((lost / AIRFRAME_PARTS.length) * 100);
  return true;
}

/** Fold every active failure and the fitted refits into the flight model's handling modifiers. */
export function applyDamageToHandling(damage, flight) {
  const mods = flight.mods;
  mods.powerMul = 1;
  mods.liftMul = damage.traits.liftMul ?? 1;
  mods.dragAdd = 0;
  mods.dragMul = damage.traits.dragMul ?? 1;
  mods.rollBias = 0;
  mods.pitchAuthMul = 1;
  mods.rollAuthMul = 1;
  mods.yawAuthMul = 1;
  mods.fuelLeakLph = 0;
  mods.brakeMul = damage.traits.brakeMul ?? 1;
  mods.asiErrorKt = 0;
  mods.visibility = 1;
  mods.vibration = 0;
  mods.flapsJam = false;
  for (const failure of damage.active) {
    const effect = failure.effect;
    if (effect.powerMul) mods.powerMul *= effect.powerMul;
    if (effect.liftMul) mods.liftMul *= effect.liftMul;
    if (effect.dragAdd) mods.dragAdd += effect.dragAdd;
    if (effect.rollBias) mods.rollBias += effect.rollBias;
    if (effect.pitchAuthMul) mods.pitchAuthMul *= effect.pitchAuthMul;
    if (effect.rollAuthMul) mods.rollAuthMul *= effect.rollAuthMul;
    if (effect.yawAuthMul) mods.yawAuthMul *= effect.yawAuthMul;
    if (effect.fuelLeakLph) mods.fuelLeakLph += effect.fuelLeakLph;
    if (effect.brakeMul) mods.brakeMul *= effect.brakeMul;
    if (effect.asiErrorKt && !damage.traits.pitotHeat) mods.asiErrorKt += effect.asiErrorKt;
    if (effect.visibility) mods.visibility = Math.min(mods.visibility, effect.visibility);
    if (effect.vibration) mods.vibration = Math.max(mods.vibration, effect.vibration);
    if (effect.flapsJam) mods.flapsJam = true;
  }
  return mods;
}

/** One line per hurt part for the HUD: health, the annunciator caption, and what the pilot feels. */
export function damageReport(damage) {
  return AIRFRAME_PARTS.filter((name) => damage.parts[name].failures.length > 0).map((name) => {
    const part = damage.parts[name];
    return { part: name, label: name.toUpperCase().replace('-', ' '), healthPct: Math.round(part.health * 100), annunciator: part.failures[part.failures.length - 1].annunciator, feel: part.failures.map((failure) => effectWords(failure.effect)).join(' \u00b7 ') };
  });
}

/** What an effect does to the handling, in the short words the damage panel prints. */
export function effectWords(effect) {
  const words = [];
  if (effect.powerMul) words.push(`POWER \u2212${Math.round((1 - effect.powerMul) * 100)}%`);
  if (effect.liftMul) words.push(`LIFT \u2212${Math.round((1 - effect.liftMul) * 100)}%`);
  if (effect.dragAdd) words.push('MORE DRAG');
  if (effect.rollBias) words.push(effect.rollBias > 0 ? 'ROLLS RIGHT' : 'ROLLS LEFT');
  if (effect.pitchAuthMul) words.push(`PITCH ${Math.round(effect.pitchAuthMul * 100)}%`);
  if (effect.rollAuthMul) words.push(`ROLL ${Math.round(effect.rollAuthMul * 100)}%`);
  if (effect.yawAuthMul) words.push(`RUDDER ${Math.round(effect.yawAuthMul * 100)}%`);
  if (effect.fuelLeakLph) words.push(`LEAK ${Math.round(effect.fuelLeakLph)} L/H`);
  if (effect.brakeMul) words.push(`BRAKES ${Math.round(effect.brakeMul * 100)}%`);
  if (effect.asiErrorKt) words.push(`ASI ${effect.asiErrorKt > 0 ? '+' : '\u2212'}${Math.abs(effect.asiErrorKt)} KT`);
  if (effect.visibility) words.push('GLASS PITTED');
  if (effect.vibration) words.push('ROUGH RUNNING');
  if (effect.flapsJam) words.push('FLAPS JAMMED');
  return words.join(' \u00b7 ');
}

/** The whole aircraft's handling in one line, for the cover of the damage panel. */
export function handlingSummary(flight) {
  const mods = flight.mods;
  const words = [];
  if (mods.powerMul < 0.995) words.push(`FULL POWER NOW ${Math.round(mods.powerMul * 100)}%`);
  if (Math.abs(mods.rollBias) > 0.01) words.push(mods.rollBias > 0 ? 'PULLS RIGHT' : 'PULLS LEFT');
  if (mods.pitchAuthMul < 0.995) words.push(`PITCH ${Math.round(mods.pitchAuthMul * 100)}%`);
  if (mods.rollAuthMul < 0.995) words.push(`ROLL ${Math.round(mods.rollAuthMul * 100)}%`);
  if (mods.yawAuthMul < 0.995) words.push(`RUDDER ${Math.round(mods.yawAuthMul * 100)}%`);
  if (mods.fuelLeakLph > 0) words.push(`LEAK ${Math.round(mods.fuelLeakLph)} L/H`);
  if (Math.abs(mods.asiErrorKt) > 0.5) words.push('ASI UNRELIABLE');
  return words.length > 0 ? words.join(' \u00b7 ') : 'HANDLING AS BUILT';
}

function triggerMet(damage, failure, flight, ctx, dt) {
  const trigger = failure.trigger;
  const read = flight.read;
  const timers = damage.timers;
  const hold = (condition, seconds, rate = 1) => {
    timers[failure.id] = condition ? (timers[failure.id] ?? 0) + dt * rate : Math.max(0, (timers[failure.id] ?? 0) - dt * 0.5);
    return timers[failure.id] >= seconds;
  };
  switch (trigger.kind) {
    case 'ash-exposure':
      return hold(ctx.ashInside, trigger.seconds, (1 - (damage.traits.ashResist ?? 0)) * (0.5 + (ctx.ashDensity ?? 0.5)));
    case 'overspeed':
      return hold(read.trueKt > flight.spec.vneKt + trigger.kt, trigger.seconds);
    case 'over-g':
      return !flight.onGround && read.g > trigger.g;
    case 'hard-landing':
      return ctx.events.some((event) => (event.type === 'touchdown' || event.type === 'bounce') && event.sinkFpm > trigger.fpm);
    case 'overboost':
      return (ctx.firewalledSec ?? 0) >= trigger.seconds;
    case 'fuel-starve':
      return hold(flight.fuelL < trigger.belowL && Math.abs(read.rollDeg) > trigger.bankDeg, 2);
    case 'rough-field':
      return flight.onGround && !read.runwayId && read.groundKt > trigger.kt;
    case 'crater-heat':
      return hold(ctx.craterDistM < trigger.withinM && flight.pos.y < ctx.craterRimM + 500, trigger.seconds);
    default:
      return false;
  }
}
