// Flies one sortie. The runner owns the `run` object described in docs/architecture.md and steps every
// system against it in a fixed order: controls and flight at 120 Hz, then the ash clock, the two
// disciplines, the fuel plan, damage, the landing and crash readers, the mission, the decisions, the
// record and the radio once a frame. It has no drawing in it, so the same code flies a sortie in a
// browser, in a screenshot scene and in the headless flight check.
import * as THREE from '../../../vendor/three.module.min.js';
import { createFlight, stepFlight, aeroFromSpec, FIXED_STEP, KT } from '../../3-feel-and-polish/flightModel.js';
import { createStick, answerControls } from '../../3-feel-and-polish/controlsAnswerAtEverySpeed.js';
import { readLanding } from '../../3-feel-and-polish/landingsReadAsWhatHappened.js';
import { readCrash } from '../../3-feel-and-polish/crashesReadAsWhatHappened.js';
import { runwayRelative, runwayApproachPoint } from '../../1-complete-flight-game/runwayAndTargetRings.js';
import { startAshPlumeClock, advanceAshClock, ashAt, closesInSec, newlyClosed, formatClock } from '../../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';
import { clockStartForPar } from './sortiePar.js';
import { createThrottleDiscipline, judgeThrottleDiscipline, throttleForPhase } from '../../2-fun-and-depth/throttleDiscipline.js';
import { createTurnDiscipline, judgeTurnDiscipline, disciplineMultiplier } from '../../2-fun-and-depth/turnDiscipline.js';
import { createFuelPlan, planFuel, fuelForDistanceL } from '../../2-fun-and-depth/fuelPlanning.js';
import { createDamage, watchDamageThatChangesHandling, strikeFailure, applyDamageToHandling } from '../../2-fun-and-depth/16DamageFailuresOn10PartsChangeHandling.js';
import { startMissionWithDifferentGoals, stepMission, missionTargets, missionLandingField, skipToStage } from '../../2-fun-and-depth/12MissionsWith9DifferentGoals.js';
import { openSortieDecisions, watchDecisions, takeDecision } from '../../2-fun-and-depth/5SortieDecisionsWithACost.js';
import { startWeatherFront, blowWeatherFront, readWeatherFront, frontPayBonus } from '../../2-fun-and-depth/5WeatherFrontsMake60Flights.js';
import { createFlightRecord, noteFrame, noteEvent, closeRecord } from './flightRecord.js';
import { createRadio, keyRadio } from './radioOperator.js';
import { awardMedals } from './medalBoard.js';
import { resolveSpec, refitTraits } from './refitWorkshop.js';

const FINAL_APPROACH_M = 2200;
const CLOSING_SOON_SEC = 90;

/** Start a sortie: resolve the aircraft, place it, start the clock, the mission and every record. */
export function startSortieRun(content, world, sortie, options = {}) {
  const aircraft = content.AIRCRAFT.find((entry) => entry.id === sortie.aircraft) ?? content.AIRCRAFT[0];
  const refits = options.refits ?? [];
  const spec = resolveSpec(aircraft, refits);
  const traits = refitTraits(refits);
  const stage = content.PLUME_STAGES.find((entry) => entry.id === sortie.plume.stage) ?? content.PLUME_STAGES[0];
  // The weather front: the one the pilot picked, else one the sortie names, else Settled Air (the wind as written).
  const front = pickFront(content, options.front ?? sortie.front);
  const weather = startWeatherFront(front, sortie.wind, KT);
  const env = { wind: new THREE.Vector3(weather.wind.x, weather.wind.y, weather.wind.z), groundAt: world.groundAt };
  const origin = world.fieldById(sortie.origin);
  const run = {
    sortie, aircraft, spec, traits, env, world,
    weather: { id: weather.id, name: weather.name, payMul: weather.payMul, state: weather, read: readWeatherFront(weather, origin ? origin.headingDeg : null) },
    flight: createFlight(spec, originPose(spec, origin, sortie, world)),
    stick: createStick(sortie.start === 'airborne' ? 0.7 : 0),
    pilot: { pitch: 0, roll: 0, yaw: 0, throttle: 0, throttleSet: null, brake: false, drop: false, choose: null, flapsStep: 0 },
    clock: startAshPlumeClock(stage, 0, world.crater),
    ash: { inside: false, edgeDistM: Infinity, density: 0, exposureSec: 0 },
    fuel: createFuelPlan(spec),
    damage: createDamage(content.FAILURES, traits),
    throttle: createThrottleDiscipline(),
    turn: createTurnDiscipline(),
    record: createFlightRecord(sortie),
    radio: createRadio(content.RADIO_LINES),
    cargoKg: sortie.cargo.kg, payKr: sortie.payKr, payNotes: [`BASE PAY ${sortie.payKr} KR`],
    timeSec: 0, events: [], landing: null, crash: null, over: null, overReason: '', stats: null, medals: [],
    flapSetting: 0, phase: 'cruise', target: null, landingField: origin, landingTrack: null, lastStallSec: -99, flags: {},
    content,
  };
  run.par = clockStartForPar(sortie, spec, world, stage, run.clock);
  advanceAshClock(run.clock, run.par.startSec);
  run.record.frontId = weather.id;
  run.flight.cargoKg = run.cargoKg;
  run.flight.fuelL = Math.min(sortie.fuelL, spec.maxFuelL);
  run.tools = makeTools(run);
  run.mission = startMissionWithDifferentGoals(sortie, content.goalsByKind, run, 0);
  run.desk = openSortieDecisions(sortie, content.decisionsByKind);
  if (options.fromStage) resumeFromStage(run, options);
  applyDamageToHandling(run.damage, run.flight);
  refreshRoute(run);
  run.events.push({ type: 'sortie-start', strip: origin.name });
  return run;
}

/** Advance the sortie by one frame of real time; the flight itself runs in fixed steps inside it. */
export function stepSortieRun(run, frameDt) {
  if (run.over) return run;
  const { flight, stick, pilot, env, clock } = run;
  const steps = Math.max(1, Math.min(12, Math.round(frameDt / FIXED_STEP)));
  const dt = steps * FIXED_STEP;
  if (pilot.flapsStep && !flight.mods.flapsJam) run.flapSetting = Math.max(0, Math.min(1, run.flapSetting + pilot.flapsStep * 0.5));
  for (let i = 0; i < steps; i++) {
    answerControls(stick, pilot, flight, FIXED_STEP);
    flight.throttle = stick.throttle;
    if (!flight.mods.flapsJam) flight.flaps += Math.max(-0.4 * FIXED_STEP, Math.min(0.4 * FIXED_STEP, run.flapSetting - flight.flaps));
    blowWeatherFront(run.weather.state, run.timeSec + i * FIXED_STEP, env.wind);
    for (const event of stepFlight(flight, stick, env, FIXED_STEP)) run.events.push(event);
  }
  run.weather.read = readWeatherFront(run.weather.state, run.landingField ? run.landingField.headingDeg : null);
  advanceAshClock(clock, dt);
  updateAsh(run, dt);
  run.phase = phaseOf(run);
  judgeThrottleDiscipline(run.throttle, stick, flight, dt);
  judgeTurnDiscipline(run.turn, flight, dt);
  run.throttle.advice = throttleForPhase(flight, run.phase);
  refreshRoute(run);
  planFuel(run.fuel, flight, { toStripM: run.toStripM, stripName: run.landingField.name.toUpperCase() }, dt);
  for (const event of run.fuel.events) run.events.push(event);
  const craterDistM = Math.hypot(flight.pos.x - run.world.crater.x, flight.pos.z - run.world.crater.z);
  const struck = watchDamageThatChangesHandling(run.damage, flight, { ashInside: run.ash.inside, ashDensity: run.ash.density, events: run.events, firewalledSec: run.throttle.firewalledSec, craterDistM, craterRimM: run.world.crater.rimM }, dt);
  for (const failure of struck) run.events.push({ type: 'damage-taken', part: failure.part.replace('-', ' '), name: failure.name, annunciator: failure.annunciator });
  readContacts(run);
  // Going past the never-exceed speed is called out once each time it happens.
  const pastVne = Number.isFinite(flight.read.kt) && flight.read.kt > run.spec.vneKt;
  if (pastVne && !run.flags.pastVne) run.events.push({ type: 'overspeed', kt: Math.round(flight.read.kt) });
  run.flags.pastVne = pastVne;
  if (!run.over) {
    stepMission(run.mission, run, dt);
    watchDecisions(run.desk, run, dt);
    if (pilot.choose !== null && run.desk.open) takeDecision(run.desk, run, pilot.choose);
    watchStrips(run);
    if (run.mission.failed) endRun(run, 'failed', String(run.mission.failed));
    else if (run.mission.done) endRun(run, 'complete', run.sortie.debrief.win);
  }
  noteFrame(run.record, run, dt);
  for (const event of run.events) {
    noteEvent(run.record, event, run);
    keyRadio(run.radio, event, run);
  }
  run.frameEvents = run.events;
  run.events = [];
  run.timeSec += dt;
  pilot.drop = false;
  pilot.choose = null;
  pilot.flapsStep = 0;
  return run;
}

/** What the progress file keeps of a finished run. */
export function summariseRun(run) {
  return { sortieId: run.sortie.id, frontId: run.weather ? run.weather.id : null, completed: run.over === 'complete', payKr: run.over === 'complete' ? Math.round(run.payKr) : 0, medals: run.medals.map((medal) => medal.id), landingGrade: run.landing ? run.landing.grade : null };
}

function pickFront(content, frontId) {
  const fronts = content.FRONTS ?? [];
  return fronts.find((entry) => entry.id === frontId) ?? fronts.find((entry) => entry.id === 'settled-air') ?? fronts[0] ?? null;
}

function originPose(spec, origin, sortie, world) {
  const rad = (origin.headingDeg * Math.PI) / 180;
  const gear = aeroFromSpec(spec).gearHeightM;
  if (sortie.start === 'airborne') {
    const out = origin.lengthM / 2 + 1500;
    return { x: origin.x + Math.sin(rad) * out, z: origin.z - Math.cos(rad) * out, y: origin.elevationM + 260, headingDeg: origin.headingDeg, pitchDeg: 3, kt: spec.cruiseKt * 0.85, throttle: 0.7, onGround: false, groundM: origin.elevationM };
  }
  const back = origin.lengthM / 2 - 35;
  const x = origin.x - Math.sin(rad) * back;
  const z = origin.z + Math.cos(rad) * back;
  const groundM = world.groundAt(x, z).heightM;
  return { x, z, y: groundM + gear, headingDeg: origin.headingDeg, pitchDeg: 2.5, kt: 0, throttle: 0, onGround: true, groundM };
}

function resumeFromStage(run, options) {
  const { spec, world } = run;
  const carry = options.carry ?? {};
  skipToStage(run.mission, options.fromStage, run);
  if (carry.clockSec) advanceAshClock(run.clock, carry.clockSec);
  if (carry.closesInSec) {
    // Resume with the landing strip this many seconds from closing (the clock runs on from there).
    const field = world.fieldById(missionLandingField(run.mission));
    const left = field ? closesInSec(run.clock, field) : Infinity;
    if (Number.isFinite(left) && left > carry.closesInSec) advanceAshClock(run.clock, left - carry.closesInSec);
  }
  for (const id of carry.failures ?? []) {
    const failure = run.content.FAILURES.find((entry) => entry.id === id);
    if (failure) strikeFailure(run.damage, failure);
  }
  const target = missionTargets(run.mission, run).find((entry) => entry.status === 'next');
  let pose;
  if (target && target.kind === 'runway') {
    const field = world.fieldById(target.fieldId);
    const point = runwayApproachPoint(field, options.finalM ?? 3000, 3.6);
    pose = { x: point.x, y: point.y, z: point.z, headingDeg: field.headingDeg, pitchDeg: 1, kt: spec.stallKt * 1.34, throttle: 0.46, flaps: 1, onGround: false, groundM: field.elevationM };
    run.flapSetting = 1;
  } else if (target) {
    const dx = target.x - run.flight.pos.x;
    const dz = target.z - run.flight.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    const headingDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
    pose = { x: target.x - (dx / len) * 1800, y: target.y ?? 400, z: target.z - (dz / len) * 1800, headingDeg, pitchDeg: 2, kt: spec.cruiseKt * 0.85, throttle: 0.7, onGround: false, groundM: 0 };
  }
  if (pose) {
    run.flight = createFlight(spec, pose);
    run.stick = createStick(pose.throttle);
  }
  run.flight.fuelL = Math.min(carry.fuelL ?? run.sortie.fuelL * 0.5, spec.maxFuelL);
  run.cargoKg = carry.cargoKg ?? run.cargoKg;
  run.flight.cargoKg = run.cargoKg;
  run.timeSec = carry.flownSec ?? 0;
}

function makeTools(run) {
  const distanceM = (point) => (point ? Math.hypot(point.x - run.flight.pos.x, point.z - run.flight.pos.z) : Infinity);
  return {
    distanceM,
    bearingDeg: (point) => ((Math.atan2(point.x - run.flight.pos.x, -(point.z - run.flight.pos.z)) * 180) / Math.PI + 360) % 360,
    etaSec: (point) => distanceM(point) / (Math.max(run.flight.read.groundKt ?? 0, run.spec.cruiseKt * 0.6) * KT),
    closesInSec: (fieldId) => closesInSec(run.clock, run.world.fieldById(fieldId)),
    formatClock,
    fuelToReachL: (point) => fuelForDistanceL(run.fuel, run.flight, distanceM(point)),
    runwayRelative,
    push: (type, data = {}) => run.events.push({ type, ...data }),
  };
}

function refreshRoute(run) {
  const targets = missionTargets(run.mission, run);
  run.targets = targets;
  run.target = targets.find((entry) => entry.status === 'next') ?? null;
  const fieldId = missionLandingField(run.mission);
  run.landingField = run.world.fieldById(fieldId) ?? run.landingField;
  const toTarget = run.target ? run.tools.distanceM(run.target) : 0;
  const onward = run.target && run.target.fieldId !== run.landingField.id ? Math.hypot(run.target.x - run.landingField.x, run.target.z - run.landingField.z) : 0;
  run.toStripM = run.target ? toTarget + onward : run.tools.distanceM(run.landingField);
  run.stripClosesInSec = closesInSec(run.clock, run.landingField);
}

function updateAsh(run, dt) {
  const { flight, clock, ash } = run;
  const now = ashAt(clock, flight.pos.x, flight.pos.y, flight.pos.z);
  if (now.inside && !ash.inside) run.events.push({ type: 'plume-inside' });
  if (!now.inside && now.edgeDistM < 500 && ash.edgeDistM >= 500) run.events.push({ type: 'plume-edge' });
  ash.inside = now.inside;
  ash.edgeDistM = now.edgeDistM;
  ash.density = now.density;
  if (now.inside) ash.exposureSec += dt;
}

function phaseOf(run) {
  const { flight, target } = run;
  if (flight.onGround) return flight.throttle > 0.5 ? 'takeoff' : 'ground';
  if (run.ash.inside) return 'ash';
  if (target && target.kind === 'runway' && run.tools.distanceM(target) < 3500) return 'approach';
  if (flight.read.vsFpm > 350) return 'climb';
  return 'cruise';
}

function readContacts(run) {
  const { flight, world } = run;
  for (const event of run.events.slice()) {
    if (event.type === 'stall') {
      run.lastStallSec = run.timeSec;
      run.events.push({ type: 'stall-warning', kt: Math.round(event.kt) });
    } else if (event.type === 'liftoff') {
      // The radio operator keys its take-off lines from this lift-off; a new landing can now be read.
      run.landingTrack = null;
      run.flags.tookOff = true;
    } else if (event.type === 'touchdown' && !run.landingTrack) {
      const field = event.runwayId ? world.fieldById(event.runwayId) : null;
      run.landingTrack = { touchdown: event, field, rel: field ? runwayRelative(field, event.x, event.z) : null, bounces: 0, stopped: false };
      run.landing = landingReading(run, 0, false);
      run.events.push({ type: run.landing.points >= 3 ? 'touchdown-smooth' : run.landing.points === 2 ? 'touchdown-firm' : 'touchdown-hard', sinkFpm: Math.round(event.sinkFpm), kt: Math.round(event.kt), strip: field ? field.name : 'open ground' });
    } else if (event.type === 'bounce' && run.landingTrack) {
      run.landingTrack.bounces += 1;
    } else if (event.type === 'crash') {
      const nearest = world.fields.map((field) => ({ name: field.name, distanceM: Math.hypot(field.x - event.x, field.z - event.z) })).sort((p, q) => p.distanceM - q.distanceM)[0];
      run.crash = readCrash({ event, flight, nearestField: nearest, fuelL: flight.fuelL, stalledBefore: run.timeSec - run.lastStallSec < 5, ashInside: run.ash.inside, damageNames: run.damage.active.map((failure) => failure.name) });
      run.crash.event = event;
      endRun(run, 'failed', run.crash.sentence);
    }
  }
  const track = run.landingTrack;
  if (track && !track.stopped && flight.onGround && flight.read.groundKt < 3) {
    track.stopped = true;
    const rolloutM = Math.hypot(flight.pos.x - track.touchdown.x, flight.pos.z - track.touchdown.z);
    run.landing = landingReading(run, rolloutM, track.field ? flight.read.runwayId === track.field.id : false);
  }
}

function landingReading(run, rolloutM, stoppedOnRunway) {
  const track = run.landingTrack;
  const stageDef = run.mission.stages[run.mission.stageIndex] ? run.mission.stages[run.mission.stageIndex].def : {};
  let crosswindKt = 0;
  if (track.field) {
    const rad = (track.field.headingDeg * Math.PI) / 180;
    crosswindKt = Math.abs(run.env.wind.x * Math.cos(rad) + run.env.wind.z * Math.sin(rad)) / KT;
  }
  const reading = readLanding({ touchdown: track.touchdown, field: track.field, rel: track.rel, bounces: track.bounces, rolloutM, stoppedOnRunway, limits: { maxSinkFpm: stageDef.maxSinkFpm ?? 500, gearStrengthFpm: run.spec.gearStrengthFpm, stallKt: run.spec.stallKt }, crosswindKt });
  // The landing goals check the sink rate of the touchdown they are judging.
  reading.sinkFpm = track.touchdown.sinkFpm;
  reading.touchdownKt = track.touchdown.kt;
  return reading;
}

function watchStrips(run) {
  const { flight, flags } = run;
  for (const field of newlyClosed(run.clock, run.world.fields)) run.events.push({ type: 'strip-closed', strip: field.name });
  const left = run.stripClosesInSec;
  if (left < CLOSING_SOON_SEC && left > 0 && !flags.closingSoon) {
    flags.closingSoon = true;
    run.events.push({ type: 'strip-closing-soon', strip: run.landingField.name, clock: formatClock(left) });
  }
  if (run.target && run.target.kind === 'runway' && !flight.onGround && run.tools.distanceM(run.target) < FINAL_APPROACH_M && flight.read.aglFt < 900 && !flags.final) {
    flags.final = true;
    run.events.push({ type: 'final-approach', strip: run.landingField.name });
  }
  const downOnIt = flight.onGround && flight.read.runwayId === run.landingField.id;
  if (left <= 0 && !downOnIt) endRun(run, 'failed', `The ash closed ${run.landingField.name} before you were down on it.`);
}

function endRun(run, outcome, reason) {
  if (run.over) return;
  run.over = outcome;
  run.overReason = reason;
  run.record.completed = outcome === 'complete';
  if (outcome === 'complete') {
    const multiplier = Math.max(run.record.peakMultiplier ?? 1, disciplineMultiplier(run.throttle, run.turn));
    if (multiplier > 1) {
      const bonus = Math.round(run.payKr * 0.05 * (multiplier - 1));
      run.payKr += bonus;
      run.payNotes.push(`DISCIPLINE x${multiplier}: +${bonus} KR`);
    }
    if (run.landing) {
      const bonus = run.landing.points * 25;
      run.payKr += bonus;
      run.payNotes.push(`LANDING ${run.landing.grade}: +${bonus} KR`);
    }
    // The front's rate goes on last, over everything the sortie earned; Settled Air adds nothing.
    const weatherBonus = frontPayBonus(run.weather.state, run.payKr);
    if (weatherBonus) {
      run.payKr += weatherBonus.bonusKr;
      run.payNotes.push(weatherBonus.note);
    }
    const margin = Math.max(0, Math.round(run.stripClosesInSec));
    run.payNotes.push(`${formatClock(margin)} LEFT ON THE ASH CLOCK`);
    // The record's margin is the same reading, taken at the stop, so the debrief shows one number.
    if (run.record) run.record.marginToClosureSec = margin;
  } else {
    run.payNotes.push('NO PAY: SORTIE FAILED');
  }
  run.events.push({ type: outcome === 'complete' ? 'sortie-complete' : 'sortie-failed', strip: run.landingField.name });
  run.stats = closeRecord(run.record, run);
  run.medals = awardMedals(run.content.MEDALS, run.stats);
}
