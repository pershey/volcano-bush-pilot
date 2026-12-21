// Par for a sortie: how long its route should take a tidy pilot, worked out from the stage list and the
// aircraft's cruise speed, and from that how late the dispatcher can send the aircraft out. The ash clock
// is started so that every strip the sortie needs stays open for one and a half times par plus a
// minute and a half: tight enough that the clock is always in the pilot's eye, loose enough for one
// go-around.
import { KT } from '../../3-feel-and-polish/flightModel.js';
import { closesInSec, advanceAshClock } from '../../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';

// The time terms are fitted to what the autopilot really takes: a take-off roll and climb-out, a
// circuit and landing on each strip, and a backtrack on a short strip before taking off from it again.
const PAR_RULES = { slack: 1.5, spareSec: 90, enrouteSpeed: 0.78, takeoffSec: 45, landingSec: 75, backtrackSec: 30, stageSec: 25 };
// The footprint the clock may be wound back to: a plume this small is still a plume on the map.
const MIN_RADIUS_M = 800;

/** Seconds a tidy pilot needs to finish each stage, cumulative: [{ stageIndex, atSec, fieldId }]. */
export function sortiePar(sortie, spec, world) {
  const speed = spec.cruiseKt * PAR_RULES.enrouteSpeed * KT;
  const origin = world.fieldById(sortie.origin);
  let at = { x: origin.x, z: origin.z };
  let sec = sortie.start === 'airborne' ? 0 : PAR_RULES.takeoffSec;
  return sortie.stages.map((stage, stageIndex) => {
    for (const id of routePoints(stage)) {
      const point = world.pointOf(id);
      if (!point) continue;
      sec += Math.hypot(point.x - at.x, point.z - at.z) / speed;
      at = point;
    }
    sec += PAR_RULES.stageSec;
    // The goal ids are the ones in content/goals.
    if (stage.goal === 'survey-orbit') sec += (stage.seconds ?? 30) * 1.2 + 20;
    if (stage.goal === 'plume-sample') sec += (stage.seconds ?? 30) * 1.5 + 60;
    if (stage.goal === 'airdrop') sec += ((stage.crates ?? 1) - 1) * 55;
    if (stage.goal === 'medevac-pickup') sec += PAR_RULES.landingSec + (stage.loadSeconds ?? 10) + PAR_RULES.backtrackSec + PAR_RULES.takeoffSec;
    if (stage.goal === 'precision-landing' || stage.goal === 'dead-stick') sec += PAR_RULES.landingSec;
    return { stageIndex, atSec: sec, fieldId: typeof stage.airfield === 'string' ? stage.airfield : null };
  });
}

/**
 * Where on the plume stage's clock the sortie starts (seconds, negative to wind the plume back before
 * the stage's own start, down to a small footprint) so that its strips outlast par with slack.
 * tight is true when even the smallest footprint leaves less than that.
 */
export function clockStartForPar(sortie, spec, world, stage, freshClock) {
  const par = sortiePar(sortie, spec, world);
  const growMs = (stage.growthKmPerMin * 1000) / 60;
  const earliest = growMs > 0 ? -Math.max(0, stage.radiusKm * 1000 - MIN_RADIUS_M) / growMs : 0;
  // Read the closing times off a copy of the clock wound back to the earliest start, so a strip the
  // stage's own footprint already covers still gets its true closing time.
  const probe = { ...freshClock, footprint: { ...freshClock.footprint }, closedIds: [] };
  advanceAshClock(probe, earliest - freshClock.elapsedSec);
  let latest = Infinity;
  for (const leg of par) {
    if (!leg.fieldId) continue;
    const field = world.fieldById(leg.fieldId);
    if (!field) continue;
    const closesAt = earliest + closesInSec(probe, field);
    latest = Math.min(latest, closesAt - (leg.atSec * PAR_RULES.slack + PAR_RULES.spareSec));
  }
  const asked = (sortie.plume.clockStartMin ?? 0) * 60;
  const parSec = par.length > 0 ? par[par.length - 1].atSec : 0;
  const startSec = Number.isFinite(latest) ? Math.max(latest, earliest) : asked;
  return { startSec, parSec, tight: Number.isFinite(latest) && latest < earliest };
}

function routePoints(stage) {
  const ids = [];
  for (const gate of stage.gates ?? []) ids.push(gate.at);
  if (stage.zone && stage.zone.at) ids.push(stage.zone.at);
  for (const key of ['to', 'over', 'around', 'airfield']) if (typeof stage[key] === 'string') ids.push(stage[key]);
  return ids;
}
