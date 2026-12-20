// Goal: ferry climb. Get to a place and arrive over it above a minimum height: over the ridge, over
// the saddle, up into the sampling band. The stage tracks the climb needed against the distance
// left, so the checklist can say early whether the climb is on schedule.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const ARRIVE_M = 500;

/** The ferry-climb goal: reach the point's airspace above a set altitude. */
export default {
  id: 'ferry-climb',
  name: 'Ferry Climb',
  verb: 'Climb',
  summary: 'Fly to the place and be above the marked height when you get there.',

  begin(stage, run) {
    const point = run.world.pointOf(stage.to);
    const pos = run.flight.pos;
    return {
      to: { x: point.x, z: point.z, groundM: point.groundM, name: point.name },
      minAltM: stage.minAltM,
      distM: Math.hypot(point.x - pos.x, point.z - pos.z),
      altM: pos.y,
      bestAltM: pos.y,
      needFpm: 0,
      arrivedLow: false,
      lowCalls: 0,
      done: false,
      failed: null,
    };
  },

  step(state, stage, run) {
    if (state.done) return;
    const flight = run.flight;
    const pos = flight.pos;
    state.distM = Math.hypot(state.to.x - pos.x, state.to.z - pos.z);
    state.altM = pos.y;
    state.bestAltM = Math.max(state.bestAltM, pos.y);
    // The climb rate needed to make the height by the point at the current ground speed.
    const groundMps = Math.max(10, (flight.read.groundKt ?? 0) * 0.514444);
    const secLeft = Math.max(1, (state.distM - ARRIVE_M) / groundMps);
    state.needFpm = Math.max(0, Math.round(((state.minAltM - pos.y) / FT / secLeft) * 60));
    const over = state.distM <= ARRIVE_M;
    if (over && pos.y > state.minAltM) {
      state.done = true;
      state.arrivedLow = false;
    } else if (over && !state.arrivedLow) {
      // Arrived under the height: not a failure, but the pilot has to circle up.
      state.arrivedLow = true;
      state.lowCalls += 1;
    } else if (!over) {
      state.arrivedLow = false;
    }
  },

  targets(state) {
    return [{
      kind: 'point',
      x: state.to.x,
      y: state.minAltM,
      z: state.to.z,
      radiusM: ARRIVE_M,
      headingDeg: 0,
      label: `CLIMB ${state.to.name.toUpperCase()} ${Math.round(state.minAltM / FT / 100) * 100} FT`.slice(0, 32),
      status: state.done ? 'done' : 'next',
      altM: state.minAltM,
    }];
  },

  checklist(state) {
    const wantFt = Math.round(state.minAltM / FT / 100) * 100;
    const lines = [
      { text: `ABOVE ${wantFt} FT, NOW ${Math.round(state.altM / FT / 100) * 100}`, done: state.altM > state.minAltM || state.done },
      { text: `WITHIN ${ARRIVE_M} M OF ${state.to.name.toUpperCase()}`.slice(0, 40), done: state.distM <= ARRIVE_M || state.done },
    ];
    if (!state.done && state.needFpm > 0) lines.push({ text: `CLIMB ${state.needFpm} FPM TO MAKE IT`, done: false });
    if (state.arrivedLow) lines.push({ text: `OVERHEAD ${Math.round((state.minAltM - state.altM) / FT)} FT LOW`, done: false });
    return lines;
  },

  progress(state) {
    if (state.done) return 'Over the point, high enough';
    const shortFt = Math.max(0, Math.round((state.minAltM - state.altM) / FT));
    return `${(state.distM / 1000).toFixed(1)} km, ${shortFt} ft to climb`;
  },
};
