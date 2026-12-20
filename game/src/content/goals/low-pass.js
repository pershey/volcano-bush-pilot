// Goal: low pass. Fly low and level over a place so the people on the ground (or the cameras) get a
// good look. The run counts metres flown continuously under the height limit, and it only counts if
// the line passes within 200 m of the place. Climbing above the limit ends the run and starts over.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const NEAR_M = 200;

/** The low-pass goal: a continuous run under a height limit that passes over the place. */
export default {
  id: 'low-pass',
  name: 'Low Pass',
  verb: 'Sweep',
  summary: 'Get down under the height limit and fly a straight run over the place without climbing out.',

  begin(stage, run) {
    const point = run.world.pointOf(stage.over);
    const pos = run.flight.pos;
    return {
      over: { x: point.x, z: point.z, groundM: point.groundM, name: point.name },
      maxAglM: stage.maxAglM,
      lengthM: stage.lengthM,
      runM: 0,
      bestRunM: 0,
      runNearestM: Infinity,
      passedOver: false,
      low: false,
      attempts: 0,
      approachDeg: ((Math.atan2(point.x - pos.x, -(point.z - pos.z)) * 180) / Math.PI + 360) % 360,
      lastPos: { x: pos.x, z: pos.z },
      distM: Math.hypot(point.x - pos.x, point.z - pos.z),
      done: false,
      failed: null,
    };
  },

  step(state, stage, run) {
    if (state.done) return;
    const flight = run.flight;
    const pos = flight.pos;
    const aglM = (flight.read.aglFt ?? 0) * FT;
    state.distM = Math.hypot(state.over.x - pos.x, state.over.z - pos.z);
    const low = !flight.onGround && aglM <= state.maxAglM;
    if (low) {
      if (!state.low) {
        state.attempts += 1;
        state.runM = 0;
        state.runNearestM = Infinity;
      }
      state.runM += Math.hypot(pos.x - state.lastPos.x, pos.z - state.lastPos.z);
      state.runNearestM = Math.min(state.runNearestM, state.distM);
      state.passedOver = state.runNearestM <= NEAR_M;
      if (state.passedOver) state.bestRunM = Math.max(state.bestRunM, state.runM);
      if (state.passedOver && state.runM >= state.lengthM) state.done = true;
    } else if (state.low) {
      state.runM = 0;
      state.passedOver = false;
    }
    state.low = low;
    state.lastPos = { x: pos.x, z: pos.z };
  },

  targets(state) {
    return [{
      kind: 'pass',
      x: state.over.x,
      y: state.over.groundM + state.maxAglM * 0.6,
      z: state.over.z,
      radiusM: NEAR_M,
      headingDeg: state.approachDeg,
      label: `LOW PASS ${state.over.name.toUpperCase()}`.slice(0, 32),
      status: state.done ? 'done' : 'next',
      maxAglM: state.maxAglM,
      lengthM: state.lengthM,
      altM: state.over.groundM + state.maxAglM * 0.6,
    }];
  },

  checklist(state) {
    const limitFt = Math.round(state.maxAglM / FT / 10) * 10;
    return [
      { text: `STAY UNDER ${limitFt} FT AGL`, done: state.low || state.done },
      { text: `PASS WITHIN ${NEAR_M} M OF THE MARK`, done: state.passedOver || state.done },
      { text: `RUN ${Math.round(Math.min(state.runM, state.lengthM))} OF ${state.lengthM} M`, done: state.done },
    ];
  },

  progress(state) {
    if (state.done) return 'Pass complete';
    if (state.low) return `Low run ${Math.round(state.runM)}/${state.lengthM} m`;
    return `${(state.distM / 1000).toFixed(1)} km to the pass`;
  },
};
