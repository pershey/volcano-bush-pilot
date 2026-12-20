// Decision: sample deeper or leave. Offered halfway through a plume-sample stage. Going deeper adds
// eight seconds of ash to the job and a quarter to the pay; leaving banks what is in the pods now,
// ends the stage at once, and costs a fifth of the pay.
// Imports nothing: the numbers come from the run.
const EXTRA_SEC = 8;
const DEEPER_PAY_MUL = 1.25;
const LEAVE_PAY_MUL = 0.8;

/** The sample-deeper-or-leave decision. */
export default {
  id: 'sample-deeper-or-leave',
  title: 'Sample deeper or leave',
  question: 'The pods are half full and the engine is gritty. More?',
  maxOffers: 1,

  offerWhen(run) {
    const state = sampleState(run);
    if (!state || state.done) return false;
    return state.sampledSec >= state.needSec / 2;
  },

  // If the pods fill before the pilot answers, there is nothing left to decide.
  withdrawWhen(run) {
    const state = sampleState(run);
    return !state || state.done;
  },

  options(run) {
    const state = sampleState(run);
    const pay = run.payKr ?? 0;
    const have = state ? Math.floor(state.sampledSec) : 0;
    const need = state ? state.needSec : 0;
    const exposure = Math.round((run.ash && run.ash.exposureSec) || 0);
    return [
      { label: 'DEEPER', consequence: `${need + EXTRA_SEC} s in the ash, not ${need} (${exposure} s so far). Pay ${pay} -> ${Math.round(pay * DEEPER_PAY_MUL)} kr.` },
      { label: 'LEAVE NOW', consequence: `Bank ${have} of ${need} s and go. Pay ${pay} -> ${Math.round(pay * LEAVE_PAY_MUL)} kr.` },
    ];
  },

  take(run, params, index) {
    const state = sampleState(run);
    if (!state) return;
    const before = run.payKr ?? 0;
    if (index === 0) {
      state.needSec += EXTRA_SEC;
      run.payKr = Math.round(before * DEEPER_PAY_MUL);
      if (run.payNotes) run.payNotes.push(`Sampled deeper: ${before} -> ${run.payKr} kr`);
      return;
    }
    state.needSec = Math.floor(state.sampledSec);
    state.sampledSec = state.needSec;
    state.leftEarly = true;
    state.done = true;
    run.payKr = Math.round(before * LEAVE_PAY_MUL);
    if (run.payNotes) run.payNotes.push(`Left the plume early: ${before} -> ${run.payKr} kr`);
  },

  autoPick(run) {
    const damage = run.flight.mods ? run.flight.mods.powerMul : 1;
    const fuelOk = !run.fuel || run.fuel.marginL === undefined || run.fuel.marginL > 15;
    return damage >= 0.85 && fuelOk ? 0 : 1;
  },
};

// The active stage's state when it is a plume-sample stage, else null.
function sampleState(run) {
  const mission = run.mission;
  if (!mission || mission.done || mission.failed) return null;
  const stage = mission.stages[mission.stageIndex];
  if (!stage || stage.def.goal !== 'plume-sample' || !stage.state) return null;
  return stage.state;
}
