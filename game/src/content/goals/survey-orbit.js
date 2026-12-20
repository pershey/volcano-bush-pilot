// Goal: survey orbit. Circle a place at a set radius and height above its ground while the cameras
// run. Seconds count only while the aircraft is inside both the radius band and the height band;
// leaving the band pauses the count rather than resetting it.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const HEIGHT_BAND_M = 150;

/** The survey-orbit goal: hold a ring around a place, at height, for a number of seconds. */
export default {
  id: 'survey-orbit',
  name: 'Survey Orbit',
  verb: 'Survey',
  summary: 'Circle the place at the marked radius and height until the survey clock fills.',

  begin(stage, run) {
    const point = run.world.pointOf(stage.around);
    return {
      centre: { x: point.x, z: point.z, groundM: point.groundM, name: point.name },
      radiusM: stage.radiusM,
      toleranceM: stage.toleranceM,
      wantAltM: point.groundM + stage.altM,
      surveyedSec: 0,
      needSec: stage.seconds,
      distM: Math.hypot(point.x - run.flight.pos.x, point.z - run.flight.pos.z),
      radiusOffM: 0,
      heightOffM: 0,
      onRing: false,
      sweptDeg: 0,
      lastBearing: null,
      done: false,
      failed: null,
    };
  },

  step(state, stage, run, dt) {
    if (state.done) return;
    const pos = run.flight.pos;
    const dx = pos.x - state.centre.x;
    const dz = pos.z - state.centre.z;
    state.distM = Math.hypot(dx, dz);
    state.radiusOffM = state.distM - state.radiusM;
    state.heightOffM = pos.y - state.wantAltM;
    state.onRing = Math.abs(state.radiusOffM) <= state.toleranceM && Math.abs(state.heightOffM) <= HEIGHT_BAND_M;
    // Degrees of arc swept while on the ring: a nicety for the debrief and the progress text.
    const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
    if (state.onRing && state.lastBearing !== null) {
      let delta = bearing - state.lastBearing;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      state.sweptDeg += Math.abs(delta);
    }
    state.lastBearing = bearing;
    if (state.onRing) state.surveyedSec += dt;
    if (state.surveyedSec >= state.needSec) {
      state.surveyedSec = state.needSec;
      state.done = true;
    }
  },

  targets(state, stage) {
    return [{
      kind: 'orbit',
      x: state.centre.x,
      y: state.wantAltM,
      z: state.centre.z,
      radiusM: state.radiusM,
      headingDeg: 0,
      label: `ORBIT ${state.centre.name.toUpperCase()}`.slice(0, 32),
      status: state.done ? 'done' : 'next',
      altM: state.wantAltM,
      aboveGroundM: stage.altM,
      toleranceM: state.toleranceM,
    }];
  },

  checklist(state) {
    const radiusText = `RADIUS ${(state.radiusM / 1000).toFixed(1)} KM +/- ${state.toleranceM} M`;
    const heightFt = Math.round(state.wantAltM / FT / 100) * 100;
    return [
      { text: radiusText, done: Math.abs(state.radiusOffM) <= state.toleranceM || state.done },
      { text: `HOLD ${heightFt} FT +/- ${Math.round(HEIGHT_BAND_M / FT / 10) * 10}`, done: Math.abs(state.heightOffM) <= HEIGHT_BAND_M || state.done },
      { text: `SURVEY ${Math.floor(state.surveyedSec)} OF ${state.needSec} S`, done: state.done },
    ];
  },

  progress(state) {
    if (state.done) return `Survey done, ${Math.round(state.sweptDeg)} deg of arc`;
    if (state.onRing) return `Surveying ${Math.floor(state.surveyedSec)}/${state.needSec} s`;
    const off = state.radiusOffM > 0 ? 'wide' : 'tight';
    return `${Math.round(Math.abs(state.radiusOffM))} m ${off} of the ring`;
  },
};
