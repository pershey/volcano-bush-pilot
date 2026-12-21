// An autopilot that flies the same aircraft through the same controls as the player. It reads the
// mission's next target and asks for stick, rudder and throttle like a pilot would: take off, fly to a
// gate, slow down and drop, circle a point, fly a stabilised approach, flare, brake to a stop. The
// screenshot scenes and the headless flight check use it, and the player can hand it the aircraft with
// the autopilot key to watch how a stage is meant to be flown.
import { runwayRelative } from '../../1-complete-flight-game/runwayAndTargetRings.js';
import { KT } from '../../3-feel-and-polish/flightModel.js';
import { suggestedChoice } from '../../2-fun-and-depth/5SortieDecisionsWithACost.js';
import { ashAt } from '../../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';

const GLIDE_TAN = Math.tan((3.6 * Math.PI) / 180);

/** The autopilot's own memory between frames. */
export function createAutopilot() {
  // decideUnderSec: how long it leaves a question on the panel before answering it, as seconds left to choose.
  return { mode: 'enroute', dropCooldown: 0, flaring: false, decideUnderSec: 10, note: 'AUTOPILOT: EN ROUTE' };
}

/** Fill run.pilot for this frame from the next target. */
export function flyByAutopilot(auto, run, dt) {
  const { flight, pilot, target, spec } = run;
  const read = flight.read;
  auto.dropCooldown = Math.max(0, auto.dropCooldown - dt);
  pilot.pitch = 0;
  pilot.roll = 0;
  pilot.yaw = 0;
  pilot.throttle = 0;
  pilot.brake = false;
  if (run.desk.open && run.desk.open.secondsLeft < auto.decideUnderSec) pilot.choose = autoChoice(run);
  if (!flight.onGround) auto.takeoffFieldId = null;
  if (!target) {
    pilot.throttleSet = flight.onGround ? 0 : 0.6;
    pilot.brake = flight.onGround;
    return pilot;
  }
  if (!flight.onGround && auto.mode === 'takeoff') auto.mode = 'climbout';
  if (auto.mode === 'climbout') {
    // Climb straight ahead off the strip before turning for the target: a banked turn at tree height
    // toward rising ground is how a fast aircraft scrapes a hillside.
    if (read.aglFt * 0.3048 < 60 && !flight.onGround) {
      auto.note = 'AUTOPILOT: CLIMB-OUT';
      steer(run, trackDeg(flight), flight.pos.y + 150, spec.cruiseKt * 0.75, dt);
      return pilot;
    }
    auto.mode = 'enroute';
  }
  if (target.kind === 'runway') return flyApproach(auto, run, dt);
  if (flight.onGround) return flyTakeoff(auto, run);
  run.flapSetting = 0;
  let want = { x: target.x, z: target.z, altM: target.y ?? flight.pos.y, kt: spec.cruiseKt * 0.86 };
  const distance = Math.hypot(target.x - flight.pos.x, target.z - flight.pos.z);
  let headingDeg = bearingTo(flight, want);
  auto.note = `AUTOPILOT: TO ${target.label ?? 'TARGET'}`;
  if (target.kind === 'zone') {
    const groundM = run.world.groundAt(target.x, target.z).heightM;
    want.altM = groundM + Math.max(60, (target.maxAglM ?? 130) - 30);
    want.kt = Math.min(want.kt, (target.maxKt ?? 100) - 8);
    if (distance < 1500) run.flapSetting = 0.5;
    const lead = read.groundKt * KT * Math.sqrt((2 * Math.max(read.aglFt * 0.3048, 1)) / 9.81);
    if (distance < Math.max(40, lead + (target.radiusM ?? 100) * 0.3) && auto.dropCooldown <= 0) {
      pilot.drop = true;
      auto.dropCooldown = 2.5;
    }
  } else if (target.kind === 'orbit') {
    const radius = target.radiusM ?? 700;
    want.altM = target.y ?? flight.pos.y;
    want.kt = spec.cruiseKt * 0.75;
    if (distance < radius * 1.6) headingDeg = wrap360(headingDeg + 90 - clamp(((distance - radius) / radius) * 70, -70, 70));
  } else if (target.kind === 'plume') {
    want.altM = ((target.minAltM ?? 600) + (target.maxAltM ?? 1000)) / 2;
    want.kt = spec.cruiseKt * 0.72;
    if (run.ash.inside && run.ash.edgeDistM < -350) headingDeg = wrap360(headingDeg + 100);
  } else if (target.kind === 'point') {
    // A ferry climb only counts above the marked height, and the height hold settles a little low:
    // aim well over it so the aircraft arrives high instead of circling a few metres short.
    want.altM = (target.y ?? flight.pos.y) + 60;
  } else if (target.kind === 'pass') {
    const groundM = run.world.groundAt(flight.pos.x, flight.pos.z).heightM;
    const low = distance < 1500;
    want.altM = low ? groundM + Math.max(18, (target.maxAglM ?? 45) - 14) : (target.y ?? groundM + 120);
    want.kt = spec.cruiseKt * 0.8;
    if (low) {
      steer(run, headingDeg, Math.max(want.altM, terrainFloor(run, headingDeg, 16, 300)), want.kt, dt);
      return pilot;
    }
  }
  const clearanceM = target.kind === 'zone' && distance < 1200 ? 45 : 110;
  headingDeg = awayFromTerrain(run, headingDeg);
  steer(run, headingDeg, Math.max(want.altM, terrainFloor(run, headingDeg, clearanceM)), want.kt, dt);
  return pilot;
}

/** The lowest height that keeps a clearance over the ground along a heading, with credit for the climb on the way. */
function terrainFloor(run, headingDeg, clearanceM, reachM = 2600) {
  const { flight, world } = run;
  let top = -Infinity;
  for (const deg of [headingDeg, flight.read.headingDeg]) {
    const rad = (deg * Math.PI) / 180;
    for (let d = 0; d <= reachM; d += 200) {
      const groundM = world.groundAt(flight.pos.x + Math.sin(rad) * d, flight.pos.z - Math.cos(rad) * d).heightM;
      top = Math.max(top, groundM + clearanceM - Math.max(0, d - 500) * 0.05);
    }
  }
  return top;
}

/** If the ground ahead stands above the aircraft, turn toward the lowest way out instead of into the hill. */
function awayFromTerrain(run, headingDeg) {
  const { flight, world } = run;
  const now = flight.read.headingDeg;
  const topAlong = (deg, reachM) => {
    const rad = (deg * Math.PI) / 180;
    let top = -Infinity;
    for (let d = 300; d <= reachM; d += 300) top = Math.max(top, world.groundAt(flight.pos.x + Math.sin(rad) * d, flight.pos.z - Math.cos(rad) * d).heightM);
    return top;
  };
  // Ash counts as ground that reaches the sky, unless the target is the ash itself or lies nearer than it.
  const reachM = run.target ? Math.hypot(run.target.x - flight.pos.x, run.target.z - flight.pos.z) : 0;
  // A target on the ash's edge (a gate threaded under the shelf) is flown to straight: going round
  // would never reach it. Otherwise only a real crossing of the ash counts, not a graze of its rim.
  const targetInAsh = run.target && ashAt(run.clock, run.target.x, flight.pos.y, run.target.z).edgeDistM < 0;
  // How deep into the ash a line takes the aircraft, in metres past the edge (0 if it stays out).
  const ashDepth = (deg) => {
    if (!run.target || run.target.kind === 'plume' || targetInAsh) return 0;
    const rad = (deg * Math.PI) / 180;
    let deepest = 0;
    for (let d = 300; d <= Math.min(2400, reachM - 400); d += 300) {
      deepest = Math.max(deepest, -ashAt(run.clock, flight.pos.x + Math.sin(rad) * d, flight.pos.y, flight.pos.z - Math.cos(rad) * d).edgeDistM);
    }
    return deepest;
  };
  // Every candidate is measured from the wanted heading, so the cheapest way round is also the one that
  // still goes the right way; measuring from the nose instead sent the aircraft round in circles.
  const cost = (deg, off) => Math.max(0, topAlong(deg, 1800) - (flight.pos.y - 50)) * 4 + Math.max(0, ashDepth(deg) - 100) * 2 + Math.abs(off) * 2;
  if (topAlong(headingDeg, 1200) <= flight.pos.y - 40 && ashDepth(headingDeg) <= 100 && topAlong(now, 600) <= flight.pos.y - 30) return headingDeg;
  let best = headingDeg;
  let bestCost = Infinity;
  for (const off of [0, 25, -25, 50, -50, 75, -75, 100, -100, 130, -130, 160, -160, 180]) {
    const c = cost(headingDeg + off, off);
    if (c < bestCost) {
      bestCost = c;
      best = wrap360(headingDeg + off);
    }
  }
  return best;
}

function flyTakeoff(auto, run) {
  const { flight, pilot, spec } = run;
  const read = flight.read;
  const field = read.runwayId ? run.world.fieldById(read.runwayId) : null;
  auto.mode = 'takeoff';
  run.flapSetting = 0.5;
  if (field && auto.takeoffFieldId !== field.id) {
    // A take-off starts here. Stopped far down a short strip after a pickup: backtrack to the start of
    // the strip first, so the whole length is there for the run.
    auto.takeoffFieldId = field.id;
    auto.backtrack = runwayRelative(field, flight.pos.x, flight.pos.z).pastThresholdM > 80 ? 'turn-back' : null;
  }
  if (field && auto.backtrack) return backtrack(auto, run, field);
  auto.note = 'AUTOPILOT: TAKE-OFF';
  pilot.throttleSet = 1;
  const headingDeg = field ? field.headingDeg - clamp(runwayRelative(field, flight.pos.x, flight.pos.z).rightOfCentreM * 0.5, -12, 12) : read.headingDeg;
  pilot.yaw = clamp(turnError(read.headingDeg, headingDeg) * 0.08, -1, 1);
  pilot.pitch = read.kt > spec.stallKt * 1.12 ? 0.45 : 0;
  return pilot;
}

/** Turn round on the strip, taxi back to its start, and line up again. */
function backtrack(auto, run, field) {
  const { flight, pilot } = run;
  const read = flight.read;
  const rel = runwayRelative(field, flight.pos.x, flight.pos.z);
  auto.note = 'AUTOPILOT: BACKTRACK';
  pilot.throttleSet = 0.12;
  if (auto.backtrack === 'turn-back' || auto.backtrack === 'taxi') {
    const backDeg = wrap360(field.headingDeg + 180 + clamp(rel.rightOfCentreM * 0.5, -12, 12));
    const err = turnError(read.headingDeg, backDeg);
    pilot.yaw = clamp(err * 0.05, -1, 1);
    if (auto.backtrack === 'turn-back' && Math.abs(err) < 8) auto.backtrack = 'taxi';
    if (auto.backtrack === 'taxi') {
      pilot.throttleSet = clamp(0.3 + (16 - read.groundKt) * 0.05, 0, 0.6);
      pilot.brake = read.groundKt > 19 || rel.pastThresholdM < 45;
      if (rel.pastThresholdM < 30) auto.backtrack = 'turn-front';
    }
    return pilot;
  }
  const err = turnError(read.headingDeg, field.headingDeg);
  pilot.yaw = clamp(err * 0.05, -1, 1);
  pilot.brake = read.groundKt > 3;
  if (Math.abs(err) < 5) auto.backtrack = null;
  return pilot;
}

function flyApproach(auto, run, dt) {
  const { flight, pilot, target, spec } = run;
  const read = flight.read;
  const field = run.world.fieldById(target.fieldId);
  const rel = runwayRelative(field, flight.pos.x, flight.pos.z);
  if (flight.onGround) {
    // Sitting on another strip (a pickup done, the next stop elsewhere): go and fly there.
    if (auto.mode === 'takeoff' || (read.runwayId && read.runwayId !== field.id && read.groundKt < 30)) return flyTakeoff(auto, run);
    auto.note = 'AUTOPILOT: ROLLOUT';
    pilot.throttleSet = 0;
    pilot.brake = true;
    pilot.pitch = -0.1;
    pilot.yaw = clamp(turnError(read.headingDeg, field.headingDeg - clamp(rel.rightOfCentreM * 0.6, -10, 10)) * 0.07, -1, 1);
    return pilot;
  }
  const short = field.lengthM < 600;
  const aimM = short ? Math.min(110, field.lengthM * 0.15) : 110;
  const pathTan = approachSlope(auto, run, field, aimM);
  const established = rel.pastThresholdM < -500 && Math.abs(rel.rightOfCentreM) < 320 && Math.abs(turnError(trackDeg(flight), field.headingDeg)) < 50;
  if (auto.mode !== 'final' && established && flight.engineOn) auto.mode = 'final';
  if (auto.mode === 'final' && (rel.pastThresholdM > field.lengthM * 0.6 || Math.abs(rel.rightOfCentreM) > 700)) auto.mode = 'enroute';
  if (auto.mode !== 'final') {
    // Fly to a fix on the extended centre line, 2.6 km out, and turn in from there.
    const rad = (field.headingDeg * Math.PI) / 180;
    const back = field.lengthM / 2 + 2600;
    const fix = { x: field.x - Math.sin(rad) * back, z: field.z + Math.cos(rad) * back };
    auto.note = `AUTOPILOT: JOINING FINAL ${field.runway}`;
    run.flapSetting = 0;
    // Near the extended centre line and well out: intercept it at an angle instead of chasing the fix,
    // which only circles the fix when the aircraft arrives there pointing the wrong way.
    const before = -rel.pastThresholdM;
    const intercept = before > 1900 + Math.abs(rel.rightOfCentreM) * 0.8 && before < 7000 && Math.abs(rel.rightOfCentreM) < 1800;
    const wantDeg = intercept ? wrap360(field.headingDeg - clamp(rel.rightOfCentreM * 0.06, -60, 60)) : bearingTo(flight, fix);
    const joinDeg = awayFromTerrain(run, wantDeg);
    // Join at the glide path's height for where the turn-in will be, so final does not start high.
    const joinAltM = field.elevationM + (intercept ? pathTan * (before + aimM) + 15 : Math.max(240, pathTan * (back - field.lengthM / 2 + aimM) + 20));
    // Slow down and take half flap before the turn in: a slippery aircraft cannot lose its cruise speed
    // on a steep final with the throttle closed.
    const nearM = Math.hypot(field.x - flight.pos.x, field.z - flight.pos.z);
    if (!flight.engineOn) {
      // No engine: glide clean at best-glide speed and save the height for the strip.
      // Plan on a cautious glide ratio: the real one with the windmilling prop is nearer 6 to 1.
      const glide = 5.5;
      const threshold = { x: field.x - Math.sin(rad) * (field.lengthM / 2), z: field.z + Math.cos(rad) * (field.lengthM / 2) };
      // A key point on the extended centre line, out past whatever ground the final has to clear: glide
      // to it, circle there while high, and turn in once the height left matches the distance.
      const heightM = flight.pos.y - field.elevationM;
      const keyM = Math.max(1200, ((pathTan * 1.6) / (1 / glide)) * 300);
      const key = { x: threshold.x - Math.sin(rad) * keyM, z: threshold.z + Math.cos(rad) * keyM };
      const need = (alongM) => (alongM + aimM) / glide + 20;
      const lined = before > 300 && Math.abs(rel.rightOfCentreM) < before * 0.25 + 30 && Math.abs(turnError(trackDeg(flight), field.headingDeg)) < 40;
      const high = heightM > need(Math.max(before, keyM)) + 30;
      const glideDeg = high ? bearingTo(flight, key) : wrap360(field.headingDeg - clamp(rel.rightOfCentreM * 0.08, -60, 60));
      auto.note = `AUTOPILOT: GLIDING TO ${field.runway}`;
      steer(run, awayFromTerrain(run, glideDeg), flight.pos.y, spec.stallKt * 1.35, dt, { sinkMs: (read.groundKt * KT) / glide });
      if (read.kt > spec.stallKt * 1.45) pilot.pitch = Math.max(pilot.pitch, 0.1);
      if (lined && !high) auto.mode = 'final';
      return pilot;
    }
    if (nearM < 4500) run.flapSetting = 0.5;
    steer(run, joinDeg, Math.max(joinAltM, terrainFloor(run, joinDeg, 90)), nearM < 4500 ? spec.stallKt * 1.4 : spec.cruiseKt * 0.8, dt);
    return pilot;
  }
  auto.note = `AUTOPILOT: FINAL ${field.runway}`;
  // Gliding, flaps cost reach: hold them until the strip is made.
  run.flapSetting = !flight.engineOn ? (rel.pastThresholdM > -300 ? 1 : 0) : rel.pastThresholdM > -2400 ? 1 : 0.5;
  const toAim = Math.max(0, aimM - rel.pastThresholdM);
  let pathAltM = field.elevationM + flight.aero.gearHeightM + pathTan * toAim;
  const before = -rel.pastThresholdM;
  if (before > 150) {
    // Off the centre line the slope's terrain allowance does not hold: never let the path dip under the
    // ground just ahead of the aircraft.
    const rad = (trackDeg(flight) * Math.PI) / 180;
    let ground = -Infinity;
    for (let d = 0; d <= 500; d += 50) ground = Math.max(ground, run.world.groundAt(flight.pos.x + Math.sin(rad) * d, flight.pos.z - Math.cos(rad) * d).heightM);
    pathAltM = Math.max(pathAltM, ground + clamp(before * 0.02, 8, 30));
  }
  const wheelsM = read.aglFt * 0.3048;
  // Steer the ground track, not the nose, onto the centre line: the crab into a crosswind comes free.
  // Ask for a sideways closing speed in proportion to the offset, so the cut angle shrinks as the line
  // nears and the aircraft settles on it instead of swinging through it.
  const gsMs = Math.max(15, read.groundKt * KT);
  const trackWant = field.headingDeg - (Math.asin(clamp((rel.rightOfCentreM * 0.12) / gsMs, -0.5, 0.5)) * 180) / Math.PI;
  const headingDeg = wrap360(read.headingDeg + turnError(trackDeg(flight), trackWant));
  const speedKt = spec.stallKt * (short ? (wheelsM < 20 ? 1.15 : 1.22) : wheelsM < 20 ? 1.2 : 1.3);
  const flareM = clamp(pathTan * read.groundKt * KT * 1.4, 4, 9);
  if (wheelsM < flareM && rel.pastThresholdM > -150) {
    auto.flaring = true;
    pilot.throttleSet = 0;
    // Round out to a gentle sink and keep it: holding a nose-up attitude instead floats a fast
    // aircraft down the whole of a short strip in ground effect.
    // On a short strip, put it down firmly rather than eat the strip; firmer still once past the aim point.
    const floor = !short ? 0.45 : rel.pastThresholdM > aimM + 60 ? 1.4 : 0.8;
    const sinkWant = clamp(floor + wheelsM * 0.3, floor, 2.6);
    const climbNow = (read.vsFpm * 0.3048) / 60;
    holdAttitude(run, headingDeg, clamp(3 + (-sinkWant - climbNow) * 2.5, -1, 7), 8);
    // Kick the crab out before the wheels touch: tyres roll where the nose points, so a crabbed
    // touchdown runs off the side of a narrow strip.
    if (wheelsM < 4) pilot.yaw = clamp(turnError(read.headingDeg, field.headingDeg - clamp(rel.rightOfCentreM * 0.5, -6, 6)) * 0.08, -1, 1);
    return pilot;
  }
  steer(run, headingDeg, pathAltM, speedKt, dt, { sinkMs: read.groundKt * KT * pathTan, maxBank: 22, track: false });
  return pilot;
}

/** The glide slope for a strip: the standard angle, or steeper where the ground before it would cut the line. */
function approachSlope(auto, run, field, aimM) {
  auto.slopes = auto.slopes ?? {};
  if (auto.slopes[field.id] !== undefined) return auto.slopes[field.id];
  const rad = (field.headingDeg * Math.PI) / 180;
  const threshold = { x: field.x - Math.sin(rad) * (field.lengthM / 2), z: field.z + Math.cos(rad) * (field.lengthM / 2) };
  let slope = GLIDE_TAN;
  for (let back = 25; back <= 3500; back += 25) {
    const groundM = run.world.groundAt(threshold.x - Math.sin(rad) * back, threshold.z + Math.cos(rad) * back).heightM;
    slope = Math.max(slope, (groundM + 14 - field.elevationM) / (back + aimM));
  }
  auto.slopes[field.id] = slope;
  return slope;
}

function trackDeg(flight) {
  if (Math.hypot(flight.vel.x, flight.vel.z) < 5) return flight.read.headingDeg;
  return wrap360((Math.atan2(flight.vel.x, -flight.vel.z) * 180) / Math.PI);
}

/** Fly toward a heading, a height and a speed with bank, pitch, rudder and throttle. */
function steer(run, headingDeg, altM, kt, dt, opts = {}) {
  const { flight, pilot, spec } = run;
  const read = flight.read;
  // The wanted direction is a ground track unless the caller already turned it into a heading.
  const turn = turnError(opts.track === false ? read.headingDeg : trackDeg(flight), headingDeg);
  const bankWant = clamp(turn * 1.1, -(opts.maxBank ?? 28), opts.maxBank ?? 28);
  const altError = altM - flight.pos.y;
  const climbWant = clamp(altError * 0.14 - (opts.sinkMs ?? 0), -7.5, 6);
  const climbNow = (read.vsFpm * 0.3048) / 60;
  const pitchWant = clamp(1.5 + (climbWant - climbNow) * 1.6 + climbWant * 0.9, -11, 13);
  holdAttitude(run, null, pitchWant, null, bankWant);
  const slow = read.kt < spec.stallKt * 1.12;
  pilot.throttleSet = clamp(0.5 + (kt - read.kt) * 0.035 + climbWant * 0.06 + (slow ? 0.3 : 0), 0, 1);
  if (slow) pilot.pitch = Math.min(pilot.pitch, -0.15);
}

function holdAttitude(run, headingDeg, pitchWantDeg, maxBank, bankWantDeg) {
  const { flight, pilot } = run;
  const read = flight.read;
  const bankWant = bankWantDeg ?? clamp(turnError(read.headingDeg, headingDeg) * 1.1, -maxBank, maxBank);
  pilot.roll = clamp((bankWant - read.rollDeg) * 0.07 - flight.rates.roll * 0.6, -1, 1);
  pilot.pitch = clamp((pitchWantDeg - read.pitchDeg) * 0.14 - flight.rates.pitch * 0.9, -1, 1);
  pilot.yaw = clamp(read.slipDeg * 0.12, -1, 1);
}

function autoChoice(run) {
  const choice = suggestedChoice(run.desk, run);
  return choice === 1 ? 1 : 0;
}

function bearingTo(flight, point) {
  return wrap360((Math.atan2(point.x - flight.pos.x, -(point.z - flight.pos.z)) * 180) / Math.PI);
}

function turnError(fromDeg, toDeg) {
  let diff = wrap360(toDeg) - wrap360(fromDeg);
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

function wrap360(deg) {
  return ((deg % 360) + 360) % 360;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
