// The flight record: what one sortie actually did, gathered frame by frame and event by event, then
// closed into the stats that the medals test (the list under Medals in docs/content-format.md).
// noteFrame runs every frame, noteEvent once per event on run.events, closeRecord once when run.over
// is set. Every value comes from the run; nothing here is a target or a sample number.

/** A blank record for one sortie: every medal stat present, counters at zero. */
export function createFlightRecord(sortie) {
  return {
    sortieId: sortie ? sortie.id : null,
    sortieOrder: sortie ? sortie.order : 0,
    frontId: null,
    completed: false,
    crashed: false,
    closed: false,
    flightSec: 0,
    airborneSec: 0,
    maxKt: 0,
    maxG: 1,
    minG: 1,
    fuelStartL: null,
    fuelLeftL: 0,
    fuelUsedL: 0,
    reserveL: null,
    ashExposureSec: 0,
    throttleSmoothPct: 0,
    coordinatedPct: 0,
    bestThrottleStreakSec: 0,
    bestTurnStreakSec: 0,
    peakMultiplier: 1,
    overspeedSec: 0,
    stalls: 0,
    touchdowns: 0,
    touchdownFpm: null,
    touchdownKt: null,
    centrelineM: null,
    bounces: 0,
    totalBounces: 0,
    rolloutM: null,
    landingGradePoints: 0,
    landedOnReserve: false,
    marginToClosureSec: null,
    goArounds: 0,
    gatesCleared: 0,
    gatesMissed: 0,
    cratesOnTarget: 0,
    cratesDropped: 0,
    patientsLoaded: 0,
    patientsDelivered: 0,
    decisionsTaken: 0,
    diverted: false,
    failuresStruck: 0,
    failuresSurvived: 0,
    damageTakenPct: 0,
    partsDamaged: 0,
    reserveCalled: false,
    payKr: sortie ? sortie.payKr ?? 0 : 0,
    counts: {},
    lastBounceSec: -99,
    lastTouchdown: null,
  };
}

/** Adds one frame of flight to the record: speeds, loads, fuel, ash time and the discipline figures. */
export function noteFrame(record, run, dt) {
  const flight = run.flight;
  const read = flight ? flight.read ?? {} : {};
  record.flightSec = run.timeSec ?? record.flightSec + dt;
  if (flight) {
    if (record.fuelStartL === null) record.fuelStartL = flight.fuelL;
    record.fuelLeftL = flight.fuelL;
    if (!flight.onGround) record.airborneSec += dt;
    if (Number.isFinite(read.kt)) record.maxKt = Math.max(record.maxKt, read.kt);
    if (Number.isFinite(read.g) && !flight.crashed) {
      record.maxG = Math.max(record.maxG, read.g);
      record.minG = Math.min(record.minG, read.g);
    }
    const vne = run.spec ? run.spec.vneKt : flight.spec ? flight.spec.vneKt : Infinity;
    if (Number.isFinite(read.kt) && read.kt > vne) record.overspeedSec += dt;
  }
  if (run.fuel && Number.isFinite(run.fuel.reserveL)) record.reserveL = run.fuel.reserveL;
  if (run.ash && run.ash.inside) record.ashExposureSec += dt;
  const throttle = run.throttle;
  if (throttle) {
    if (Number.isFinite(throttle.smoothPct)) record.throttleSmoothPct = throttle.smoothPct;
    record.bestThrottleStreakSec = Math.max(record.bestThrottleStreakSec, throttle.bestStreakSec ?? 0, throttle.streakSec ?? 0);
    record.peakMultiplier = Math.max(record.peakMultiplier, throttle.multiplier ?? 1);
  }
  const turn = run.turn;
  if (turn) {
    if (Number.isFinite(turn.coordinatedPct)) record.coordinatedPct = turn.coordinatedPct;
    record.bestTurnStreakSec = Math.max(record.bestTurnStreakSec, turn.bestStreakSec ?? 0, turn.streakSec ?? 0);
    record.peakMultiplier = Math.max(record.peakMultiplier, turn.multiplier ?? 1);
  }
  if (Number.isFinite(run.payKr)) record.payKr = run.payKr;
}

/** Counts one event by type and keeps the numbers of the landing it belongs to. */
export function noteEvent(record, event, run) {
  const type = event.type;
  record.counts[type] = (record.counts[type] ?? 0) + 1;
  const now = run.timeSec ?? record.flightSec;
  switch (type) {
    case 'stall':
      record.stalls += 1;
      break;
    case 'bounce':
      record.bounces += 1;
      record.totalBounces += 1;
      record.lastBounceSec = now;
      break;
    case 'touchdown':
      // A touchdown within three seconds of a bounce is the same landing coming back down.
      if (now - record.lastBounceSec > 3) {
        record.touchdowns += 1;
        record.bounces = 0;
        record.touchdownFpm = event.sinkFpm;
        record.touchdownKt = event.airKt ?? event.kt;
        record.lastTouchdown = event;
        record.landedOnReserve = record.reserveCalled || (record.reserveL !== null && run.flight && run.flight.fuelL <= record.reserveL);
        const fieldId = event.runwayId ?? null;
        if (fieldId && run.tools && run.tools.closesInSec) record.marginToClosureSec = Math.max(0, run.tools.closesInSec(fieldId));
        const field = fieldId && run.world && run.world.fieldById ? run.world.fieldById(fieldId) : null;
        if (field && run.tools && run.tools.runwayRelative) record.centrelineM = Math.abs(run.tools.runwayRelative(field, event.x, event.z).rightOfCentreM);
      }
      break;
    case 'crash':
      record.crashed = true;
      break;
    case 'gate-cleared':
      record.gatesCleared += 1;
      break;
    case 'gate-missed':
      record.gatesMissed += 1;
      break;
    case 'crate-on-target':
      record.cratesOnTarget += 1;
      record.cratesDropped += 1;
      break;
    case 'crate-wide':
      record.cratesDropped += 1;
      break;
    case 'pickup-loaded':
      record.patientsLoaded += event.patients ?? 1;
      break;
    case 'go-around':
      record.goArounds += 1;
      break;
    case 'decision-taken':
      record.decisionsTaken += 1;
      if (event.diverted || /divert/i.test(`${event.label ?? ''} ${event.choice ?? ''}`)) record.diverted = true;
      break;
    case 'damage-taken':
      record.failuresStruck += 1;
      break;
    case 'fuel-reserve':
      record.reserveCalled = true;
      break;
    default:
      break;
  }
}

/** Fills every medal stat from the finished run and returns the record (call once, after run.over). */
export function closeRecord(record, run) {
  const flight = run.flight;
  record.completed = run.over === 'complete';
  if (run.weather && run.weather.id) record.frontId = run.weather.id;
  record.crashed = record.crashed || !!run.crash || !!(flight && flight.crashed);
  record.flightSec = run.timeSec ?? record.flightSec;
  if (flight) record.fuelLeftL = flight.fuelL;
  record.fuelUsedL = Math.max(0, (record.fuelStartL ?? record.fuelLeftL) - record.fuelLeftL);
  record.payKr = Number.isFinite(run.payKr) ? run.payKr : record.payKr;

  const landing = run.landing;
  if (landing && landing.facts) {
    const f = landing.facts;
    record.touchdownFpm = f.sink;
    record.touchdownKt = f.kt;
    record.centrelineM = f.onStrip ? f.centreM : null;
    record.bounces = f.bounces;
    record.rolloutM = f.rolloutM;
    record.landingGradePoints = landing.points;
  } else if (!landing) {
    record.landingGradePoints = 0;
    if (record.crashed) record.touchdownFpm = null;
  }

  const health = partHealth(run.damage);
  record.partsDamaged = health.filter((h) => h < 0.999).length;
  const lostPct = health.length ? (health.reduce((sum, h) => sum + (1 - h), 0) / health.length) * 100 : 0;
  record.damageTakenPct = Math.min(100, Math.round(run.damage && Number.isFinite(run.damage.takenPct) ? run.damage.takenPct : lostPct));
  const active = activeFailureNames(run.damage);
  const struck = Math.max(record.failuresStruck, active.length);
  record.failuresStruck = struck;
  record.failuresSurvived = record.completed && !record.crashed ? struck : 0;
  record.patientsDelivered = record.completed ? record.patientsLoaded : 0;

  const taken = run.desk && Array.isArray(run.desk.taken) ? run.desk.taken : [];
  record.decisionsTaken = Math.max(record.decisionsTaken, taken.length);
  if (taken.some((t) => /divert/i.test(t.label ?? ''))) record.diverted = true;
  if (record.crashed || !record.completed) record.marginToClosureSec = record.completed ? record.marginToClosureSec : null;
  record.closed = true;
  return record;
}

/** The names of the failures on board, read from the damage state whatever shape it keeps them in. */
export function activeFailureNames(damage) {
  if (!damage) return [];
  const list = damage.active ?? damage.failures ?? damage.struck ?? [];
  const items = Array.isArray(list) ? list : Object.values(list);
  return items.map((f) => (typeof f === 'string' ? f : f && (f.name ?? f.failure?.name ?? f.id))).filter(Boolean);
}

function partHealth(damage) {
  if (!damage) return [];
  const source = damage.health ?? damage.parts ?? null;
  if (!source) return [];
  const values = Array.isArray(source) ? source.map((p) => (typeof p === 'number' ? p : p.health)) : Object.values(source).map((p) => (typeof p === 'number' ? p : p && p.health));
  return values.filter((v) => Number.isFinite(v)).map((v) => Math.max(0, Math.min(1, v)));
}
