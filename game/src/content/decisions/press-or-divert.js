// Decision: press on or divert. Offered when the ash will reach the sortie's final strip less than a
// minute after the aircraft could get there. Pressing on keeps the plan and the pay; diverting moves
// the final landing to the alternate strip and costs thirty percent of the pay.
// Imports nothing: the numbers come from the run.
const MARGIN_SEC = 60;
const DIVERT_PAY_MUL = 0.7;
const GROUND_KINDS = ['precision-landing', 'medevac-pickup', 'dead-stick'];

/** The press-or-divert decision. */
export default {
  id: 'press-or-divert',
  title: 'Press on or divert',
  question: 'The ash is racing you to the strip. Keep going?',
  maxOffers: 1,

  offerWhen(run, params) {
    const stage = landingStage(run);
    if (!stage || run.flight.crashed || (run.record && run.record.diverted)) return false;
    const fieldId = fieldOf(stage);
    if (!fieldId || fieldId === params.alternate) return false;
    const point = run.world.pointOf(fieldId);
    return run.tools.closesInSec(fieldId) < run.tools.etaSec(point) + MARGIN_SEC;
  },

  options(run, params) {
    const stage = landingStage(run);
    const fieldId = stage ? fieldOf(stage) : null;
    const spareSec = fieldId ? Math.round(run.tools.closesInSec(fieldId) - run.tools.etaSec(run.world.pointOf(fieldId))) : 0;
    const alt = run.world.pointOf(params.alternate);
    const km = (run.tools.distanceM(alt) / 1000).toFixed(1);
    const fuelL = Math.ceil(run.tools.fuelToReachL(alt));
    const pay = run.payKr ?? 0;
    const pressText = spareSec >= 0
      ? `Arrive with ${run.tools.formatClock(spareSec)} before the ash.`
      : `The ash gets there ${run.tools.formatClock(-spareSec)} before you.`;
    return [
      { label: 'PRESS ON', consequence: `${pressText} Pay stays ${pay} kr.` },
      {
        label: `DIVERT TO ${alt.name.toUpperCase()}`,
        consequence: `${km} km, needs ${fuelL} L of your ${Math.floor(run.flight.fuelL)} L. Pay ${pay} -> ${Math.round(pay * DIVERT_PAY_MUL)} kr.`,
      },
    ];
  },

  take(run, params, index) {
    if (index === 0) return;
    const stage = landingStage(run);
    if (!stage) return;
    stage.def = { ...stage.def, airfield: params.alternate };
    if (stage.state) {
      stage.state.airfieldId = params.alternate;
      stage.state.finalCalled = false;
    }
    const before = run.payKr ?? 0;
    run.payKr = Math.round(before * DIVERT_PAY_MUL);
    const name = run.world.pointOf(params.alternate).name;
    if (run.payNotes) run.payNotes.push(`Diverted to ${name}: ${before} -> ${run.payKr} kr`);
    run.record = run.record ?? {};
    run.record.diverted = true;
  },

  autoPick(run, params) {
    const stage = landingStage(run);
    const fieldId = stage ? fieldOf(stage) : null;
    if (!fieldId) return 0;
    const spare = run.tools.closesInSec(fieldId) - run.tools.etaSec(run.world.pointOf(fieldId));
    const altFuel = run.tools.fuelToReachL(run.world.pointOf(params.alternate));
    return spare < 15 && altFuel < run.flight.fuelL ? 1 : 0;
  },
};

// The last stage that puts the aircraft on the ground, from the mission on the run.
function landingStage(run) {
  const mission = run.mission;
  if (!mission || mission.done || mission.failed) return null;
  for (let i = mission.stages.length - 1; i >= mission.stageIndex; i--) {
    if (GROUND_KINDS.includes(mission.stages[i].def.goal)) return mission.stages[i];
  }
  return null;
}

function fieldOf(stage) {
  return (stage.state && stage.state.airfieldId) || stage.def.airfield;
}
