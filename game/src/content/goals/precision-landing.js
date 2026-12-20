// Goal: precision landing. Put the aircraft on the named strip and stop it there. The strip can be
// changed mid-sortie (press-or-divert rewrites state.airfieldId). Stopping anywhere else, or the ash
// closing the strip first, fails the stage. The sink-rate line is graded from run.landing when the
// landing reader has filled it. Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const STOP_KT = 3;

/** The precision-landing goal: touch down on the strip, stop on it, within the sink limit. */
export default {
  id: 'precision-landing',
  name: 'Precision Landing',
  verb: 'Land',
  summary: 'Land on the named strip and stop on it before the ash closes it. Firm is fine; fast is not.',

  begin(stage, run) {
    return {
      airfieldId: stage.airfield,
      maxSinkFpm: stage.maxSinkFpm ?? 600,
      airborneSeen: !run.flight.onGround,
      wasOnGround: run.flight.onGround,
      touchdown: null,
      finalCalled: false,
      distM: 0,
      closesInSec: null,
      done: false,
      failed: null,
    };
  },

  step(state, stage, run) {
    const flight = run.flight;
    const field = run.world.fieldById(state.airfieldId);
    if (!field) {
      state.failed = `No strip called ${state.airfieldId}`;
      return;
    }
    state.distM = Math.hypot(field.x - flight.pos.x, field.z - flight.pos.z);
    state.closesInSec = run.tools.closesInSec(field.id);
    if (flight.crashed) {
      state.failed = `Wrecked on the way into ${field.name}`;
      return;
    }
    if (!flight.onGround) state.airborneSeen = true;
    const aglM = (flight.read.aglFt ?? 0) * FT;
    if (!state.finalCalled && !flight.onGround && state.distM < 3000 && aglM < 300) {
      state.finalCalled = true;
      run.tools.push('final-approach', { fieldId: field.id, distM: Math.round(state.distM) });
    }
    if (flight.onGround && !state.wasOnGround && state.airborneSeen) {
      const rel = run.tools.runwayRelative(field, flight.pos.x, flight.pos.z);
      const hit = (run.events ?? []).find((e) => e.type === 'touchdown');
      state.touchdown = {
        onStrip: rel.onRunway,
        sinkFpm: Math.round(hit ? hit.sinkFpm : Math.max(0, -(flight.read.vsFpm ?? 0))),
        kt: Math.round(flight.read.groundKt ?? 0),
        pastThresholdM: Math.round(rel.pastThresholdM),
      };
    }
    state.wasOnGround = flight.onGround;
    if (!flight.onGround && state.closesInSec !== null && state.closesInSec <= 0) {
      state.failed = `${field.name} closed under the ash before you landed`;
      return;
    }
    if (flight.onGround && state.airborneSeen && (flight.read.groundKt ?? 0) < STOP_KT) {
      const rel = run.tools.runwayRelative(field, flight.pos.x, flight.pos.z);
      if (rel.onRunway) {
        state.done = true;
        state.stoppedOnStrip = true;
      } else if (state.distM < field.lengthM) {
        state.failed = `Stopped ${Math.round(Math.abs(rel.rightOfCentreM))} m off the ${field.name} strip`;
      } else {
        state.failed = `Stopped ${(state.distM / 1000).toFixed(1)} km short of ${field.name}`;
      }
    }
  },

  targets(state, stage, run) {
    const field = run.world.fieldById(state.airfieldId);
    if (!field) return [];
    return [{
      kind: 'runway',
      fieldId: field.id,
      x: field.x,
      y: field.elevationM,
      z: field.z,
      radiusM: field.lengthM / 2,
      headingDeg: field.headingDeg,
      label: `RUNWAY ${field.runway} ${field.name.toUpperCase()}`.slice(0, 32),
      status: state.done ? 'done' : 'next',
      stop: true,
      maxSinkFpm: state.maxSinkFpm,
    }];
  },

  checklist(state, stage, run) {
    const field = run.world.fieldById(state.airfieldId);
    const name = field ? `RUNWAY ${field.runway}` : 'THE STRIP';
    const sink = sinkOf(run, state);
    const lines = [
      { text: `TOUCH DOWN ON ${name}`, done: Boolean(state.touchdown && state.touchdown.onStrip) },
      { text: sink === null ? `SINK UNDER ${state.maxSinkFpm} FPM` : `SINK ${sink} FPM, LIMIT ${state.maxSinkFpm}`, done: sink !== null && sink <= state.maxSinkFpm },
      { text: `STOP UNDER ${STOP_KT} KT ON ${name}`, done: state.done },
    ];
    if (state.closesInSec !== null && !state.done) lines.push({ text: `STRIP CLOSES IN ${run.tools.formatClock(Math.max(0, state.closesInSec))}`, done: false });
    return lines;
  },

  progress(state) {
    if (state.done) return 'Stopped on the strip';
    if (state.touchdown) return 'Rolling out';
    return `${(state.distM / 1000).toFixed(1)} km to the strip`;
  },
};

// The graded sink rate: the landing reader's number when it exists, else what this goal saw.
function sinkOf(run, state) {
  if (run.landing) {
    const value = run.landing.sinkFpm ?? run.landing.touchdownFpm;
    if (typeof value === 'number') return Math.round(value);
  }
  return state.touchdown ? state.touchdown.sinkFpm : null;
}
