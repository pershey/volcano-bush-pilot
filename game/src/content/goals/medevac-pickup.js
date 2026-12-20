// Goal: medevac pickup. Land on the named strip, stop, and hold still while the stretchers come
// aboard. The load timer only runs while the aircraft is stopped on the strip; rolling pauses it.
// When everyone is aboard the stage is done and the next stage is wherever they are going.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const STOP_KT = 3;
const KG_PER_PATIENT = 80;

/** The medevac-pickup goal: land, stop, wait out the loading, take the patients' weight aboard. */
export default {
  id: 'medevac-pickup',
  name: 'Medevac Pickup',
  verb: 'Collect',
  summary: 'Land on the strip, stop, and wait while the patients are loaded. Then fly them out.',

  begin(stage, run) {
    return {
      airfieldId: stage.airfield,
      patients: stage.patients ?? 1,
      loadSeconds: stage.loadSeconds ?? 10,
      loadedSec: 0,
      airborneSeen: !run.flight.onGround,
      stopped: false,
      loaded: false,
      finalCalled: false,
      distM: 0,
      closesInSec: null,
      done: false,
      failed: null,
    };
  },

  step(state, stage, run, dt) {
    const flight = run.flight;
    const field = run.world.fieldById(state.airfieldId);
    if (!field) {
      state.failed = `No strip called ${state.airfieldId}`;
      return;
    }
    if (state.done) return;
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
    if (!flight.onGround && state.closesInSec !== null && state.closesInSec <= 0) {
      state.failed = `${field.name} closed under the ash with ${state.patients} still waiting`;
      return;
    }
    const rel = run.tools.runwayRelative(field, flight.pos.x, flight.pos.z);
    const still = flight.onGround && (flight.read.groundKt ?? 0) < STOP_KT;
    state.stopped = still && rel.onRunway;
    if (still && !rel.onRunway && state.airborneSeen) {
      state.failed = state.distM < field.lengthM
        ? `Stopped ${Math.round(Math.abs(rel.rightOfCentreM))} m off the ${field.name} strip`
        : `Stopped ${(state.distM / 1000).toFixed(1)} km short of ${field.name}`;
      return;
    }
    if (state.stopped) {
      state.loadedSec = Math.min(state.loadSeconds, state.loadedSec + dt);
      if (state.loadedSec >= state.loadSeconds) {
        const kg = state.patients * KG_PER_PATIENT;
        run.cargoKg = (run.cargoKg ?? 0) + kg;
        flight.cargoKg = (flight.cargoKg ?? 0) + kg;
        state.loaded = true;
        state.done = true;
        run.tools.push('pickup-loaded', { fieldId: field.id, patients: state.patients, kg });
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
      waitSec: Math.max(0, Math.ceil(state.loadSeconds - state.loadedSec)),
    }];
  },

  checklist(state, stage, run) {
    const field = run.world.fieldById(state.airfieldId);
    const name = field ? `RUNWAY ${field.runway}` : 'THE STRIP';
    const left = Math.max(0, Math.ceil(state.loadSeconds - state.loadedSec));
    const lines = [
      { text: `STOP ON ${name}`, done: state.stopped || state.loaded },
      { text: state.loaded ? `${state.patients} ABOARD, +${state.patients * KG_PER_PATIENT} KG` : `HOLD STILL ${left} S TO LOAD ${state.patients}`, done: state.loaded },
    ];
    if (state.closesInSec !== null && !state.loaded) lines.push({ text: `STRIP CLOSES IN ${run.tools.formatClock(Math.max(0, state.closesInSec))}`, done: false });
    return lines;
  },

  progress(state) {
    if (state.loaded) return `${state.patients} aboard`;
    if (state.stopped) return `Loading, ${Math.ceil(state.loadSeconds - state.loadedSec)} s`;
    return `${(state.distM / 1000).toFixed(1)} km to the pickup`;
  },
};
