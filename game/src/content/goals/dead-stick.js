// Goal: dead stick. The engine is shut down the moment the stage starts; glide to the named strip and
// stop on it. The stage keeps the glide arithmetic (distance against height over the field) so the
// checklist can tell the pilot whether the strip is still within reach.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const STOP_KT = 3;

/** The dead-stick goal: engine off, glide in, stop on the strip. */
export default {
  id: 'dead-stick',
  name: 'Dead Stick',
  verb: 'Glide',
  summary: 'The engine is gone. Trade height for distance, find the strip, and stop on it.',

  begin(stage, run) {
    run.flight.engineOn = false;
    return {
      airfieldId: stage.airfield,
      airborneSeen: !run.flight.onGround,
      wasOnGround: run.flight.onGround,
      distM: 0,
      heightOverFieldM: 0,
      glideNeeded: 0,
      touchdown: null,
      finalCalled: false,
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
    if (state.done) return;
    flight.engineOn = false;
    state.distM = Math.hypot(field.x - flight.pos.x, field.z - flight.pos.z);
    state.heightOverFieldM = flight.pos.y - field.elevationM;
    state.glideNeeded = state.heightOverFieldM > 1 ? state.distM / state.heightOverFieldM : Infinity;
    state.closesInSec = run.tools.closesInSec(field.id);
    if (flight.crashed) {
      state.failed = `The glide ended ${(state.distM / 1000).toFixed(1)} km from ${field.name}`;
      return;
    }
    if (!flight.onGround) state.airborneSeen = true;
    if (!state.finalCalled && !flight.onGround && state.distM < 3000 && state.heightOverFieldM < 300) {
      state.finalCalled = true;
      run.tools.push('final-approach', { fieldId: field.id, distM: Math.round(state.distM) });
    }
    if (flight.onGround && !state.wasOnGround && state.airborneSeen) {
      const rel = run.tools.runwayRelative(field, flight.pos.x, flight.pos.z);
      state.touchdown = { onStrip: rel.onRunway, kt: Math.round(flight.read.groundKt ?? 0) };
    }
    state.wasOnGround = flight.onGround;
    if (!flight.onGround && state.closesInSec !== null && state.closesInSec <= 0) {
      state.failed = `${field.name} closed under the ash before you got down`;
      return;
    }
    if (flight.onGround && state.airborneSeen && (flight.read.groundKt ?? 0) < STOP_KT) {
      const rel = run.tools.runwayRelative(field, flight.pos.x, flight.pos.z);
      if (rel.onRunway) state.done = true;
      else if (state.distM < field.lengthM) state.failed = `Stopped ${Math.round(Math.abs(rel.rightOfCentreM))} m off the ${field.name} strip`;
      else state.failed = `Glided down ${(state.distM / 1000).toFixed(1)} km short of ${field.name}`;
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
      glideNeeded: Number.isFinite(state.glideNeeded) ? Math.round(state.glideNeeded * 10) / 10 : null,
    }];
  },

  checklist(state, stage, run) {
    const field = run.world.fieldById(state.airfieldId);
    const name = field ? `RUNWAY ${field.runway}` : 'THE STRIP';
    const glide = Number.isFinite(state.glideNeeded) ? state.glideNeeded.toFixed(1) : '--';
    // A light aircraft glides about 9 to 1 clean; past that the strip is out of reach.
    const reachable = Number.isFinite(state.glideNeeded) && state.glideNeeded <= 9;
    return [
      { text: `ENGINE OFF, ${(state.distM / 1000).toFixed(1)} KM TO GO`, done: state.done },
      { text: `GLIDE ${glide} TO 1 NEEDED, 9 MAX`, done: reachable || state.done },
      { text: `${Math.round(Math.max(0, state.heightOverFieldM) / FT / 10) * 10} FT OVER THE FIELD`, done: state.done },
      { text: `STOP UNDER ${STOP_KT} KT ON ${name}`, done: state.done },
    ];
  },

  progress(state) {
    if (state.done) return 'Down and stopped';
    if (state.touchdown) return 'Rolling out, no power';
    return `Gliding, ${(state.distM / 1000).toFixed(1)} km to the strip`;
  },
};
