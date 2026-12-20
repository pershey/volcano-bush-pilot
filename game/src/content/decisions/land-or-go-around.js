// Decision: land or go around. Offered low on final to the stage's strip. Landing commits; going
// around costs a lap of fuel and a lap of ash clock, and can be offered again (twice more at most)
// once the aircraft has climbed away and come back down the approach.
// Imports nothing: the numbers come from the run.
const FT = 0.3048;
const LAP_SEC = 100;
const OFFER_DIST_M = 1250;
const OFFER_AGL_M = 200;
const LANDING_KINDS = ['precision-landing', 'medevac-pickup'];

/** The land-or-go-around decision. */
export default {
  id: 'land-or-go-around',
  title: 'Land or go around',
  question: 'On final. Land this one?',
  maxOffers: 3,

  offerWhen(run, params) {
    const memo = memoOf(params);
    const field = approachField(run);
    if (!field || run.flight.onGround || run.flight.crashed) return false;
    const distM = Math.hypot(field.x - run.flight.pos.x, field.z - run.flight.pos.z);
    const aglM = (run.flight.read.aglFt ?? 0) * FT;
    // After a go-around, wait until the aircraft has climbed out or flown away before asking again.
    if (memo.armed === false) {
      if (distM > OFFER_DIST_M * 1.6 || aglM > OFFER_AGL_M * 1.5) memo.armed = true;
      return false;
    }
    if (memo.committed) return false;
    return distM <= OFFER_DIST_M && aglM <= OFFER_AGL_M;
  },

  withdrawWhen(run) {
    return run.flight.onGround || run.flight.crashed;
  },

  options(run) {
    const read = run.flight.read;
    const sink = Math.max(0, Math.round(-(read.vsFpm ?? 0) / 10) * 10);
    const kt = Math.round(read.kt ?? 0);
    const field = approachField(run);
    const lapL = lapFuelL(run);
    const left = field ? run.tools.closesInSec(field.id) : 0;
    const after = Math.max(0, left - LAP_SEC);
    return [
      { label: 'LAND', consequence: `Commit at ${kt} kt, sinking ${sink} fpm: ${sinkWord(run, sink)}.` },
      {
        label: 'GO AROUND',
        consequence: `One lap: about ${lapL} L and ${LAP_SEC} s. Strip clock ${run.tools.formatClock(left)} -> ${run.tools.formatClock(after)}.`,
      },
    ];
  },

  take(run, params, index) {
    const memo = memoOf(params);
    if (index === 0) {
      memo.committed = true;
      return;
    }
    memo.armed = false;
    run.record = run.record ?? {};
    run.record.goArounds = (run.record.goArounds ?? 0) + 1;
    run.tools.push('go-around', { count: run.record.goArounds });
  },

  autoPick(run) {
    const sink = -(run.flight.read.vsFpm ?? 0);
    const stage = activeStage(run);
    const limit = (stage && stage.state && stage.state.maxSinkFpm) || 600;
    const field = approachField(run);
    const left = field ? run.tools.closesInSec(field.id) : 0;
    // Go around only when the approach is bad and the ash leaves room for another lap.
    return sink > limit && left > LAP_SEC + 30 ? 1 : 0;
  },
};

/** How the sink rate now sits against the stage's touchdown limit, in a few words. */
function sinkWord(run, sink) {
  const stage = activeStage(run);
  const limit = (stage && stage.state && stage.state.maxSinkFpm) || 600;
  return sink > limit ? `over the ${limit} fpm limit` : `inside the ${limit} fpm limit`;
}

function memoOf(params) {
  params.memo = params.memo ?? {};
  return params.memo;
}

function activeStage(run) {
  const mission = run.mission;
  if (!mission || mission.done || mission.failed) return null;
  return mission.stages[mission.stageIndex] ?? null;
}

function approachField(run) {
  const stage = activeStage(run);
  if (!stage || !stage.state || !LANDING_KINDS.includes(stage.def.goal)) return null;
  return run.world.fieldById(stage.state.airfieldId);
}

function lapFuelL(run) {
  const spec = run.spec ?? run.flight.spec ?? {};
  const burn = (spec.burnLphCruise ?? 60) * ((run.flight.mods && run.flight.mods.burnMul) || 1);
  return Math.max(1, Math.round((burn * LAP_SEC) / 3600));
}
