// Goal: plume sample. Hold inside the ash edge, inside a height band, until the sample pods have
// enough seconds of ash in them. Time outside the band is not lost, it just does not count.
// The seconds needed can change mid-stage (sample-deeper-or-leave edits state.needSec).
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const EDGE_CALL_M = 600;

/** The plume-sample goal: bank seconds inside the ash edge within a height band. */
export default {
  id: 'plume-sample',
  name: 'Plume Sample',
  verb: 'Sample',
  summary: 'Fly inside the ash edge between the two heights until the pods are full. The engine will complain.',

  begin(stage) {
    return {
      sampledSec: 0,
      needSec: stage.seconds,
      minAltM: stage.minAltM,
      maxAltM: stage.maxAltM,
      inBand: false,
      inside: false,
      edgeCalled: false,
      insideCalled: false,
      edgeDistM: null,
      leftEarly: false,
      done: false,
      failed: null,
    };
  },

  step(state, stage, run, dt) {
    if (state.done) return;
    const ash = run.ash ?? { inside: false, edgeDistM: Infinity };
    const altM = run.flight.pos.y;
    state.inside = Boolean(ash.inside);
    state.edgeDistM = ash.edgeDistM ?? null;
    state.inBand = state.inside && altM >= state.minAltM && altM <= state.maxAltM;
    if (!state.edgeCalled && !state.inside && state.edgeDistM !== null && state.edgeDistM < EDGE_CALL_M) {
      state.edgeCalled = true;
      run.tools.push('plume-edge', { edgeDistM: Math.round(state.edgeDistM) });
    }
    if (!state.insideCalled && state.inside) {
      state.insideCalled = true;
      state.edgeCalled = true;
      run.tools.push('plume-inside', { altM: Math.round(altM) });
    }
    if (state.inBand) state.sampledSec += dt;
    if (state.sampledSec >= state.needSec) {
      state.sampledSec = state.needSec;
      state.done = true;
    }
  },

  targets(state, stage, run) {
    // Aim at a point just inside the footprint edge, on the side the aircraft is on.
    const clock = run.clock ?? {};
    const foot = clock.footprint ?? run.world.crater ?? { x: 0, z: 0, radiusM: 0 };
    const radiusM = foot.radiusM ?? foot.rimM ?? 0;
    const dx = run.flight.pos.x - foot.x;
    const dz = run.flight.pos.z - foot.z;
    const len = Math.hypot(dx, dz) || 1;
    const reach = Math.max(0, radiusM - 250);
    return [{
      kind: 'plume',
      x: foot.x + (dx / len) * reach,
      y: (state.minAltM + state.maxAltM) / 2,
      z: foot.z + (dz / len) * reach,
      radiusM: 250,
      headingDeg: 0,
      label: `ASH BAND ${Math.round(state.minAltM / FT / 100) * 100}-${Math.round(state.maxAltM / FT / 100) * 100} FT`,
      status: state.done ? 'done' : 'next',
      minAltM: state.minAltM,
      maxAltM: state.maxAltM,
      altM: (state.minAltM + state.maxAltM) / 2,
    }];
  },

  checklist(state) {
    const low = Math.round(state.minAltM / FT / 100) * 100;
    const high = Math.round(state.maxAltM / FT / 100) * 100;
    return [
      { text: 'INSIDE THE ASH EDGE', done: state.inside || state.done },
      { text: `HOLD ${low} TO ${high} FT`, done: state.inBand || state.done },
      { text: `SAMPLE ${Math.floor(state.sampledSec)} OF ${state.needSec} S`, done: state.done },
    ];
  },

  progress(state) {
    if (state.done) return state.leftEarly ? `Left with ${Math.floor(state.sampledSec)} s` : 'Pods full';
    if (!state.inside && state.edgeDistM !== null) return `Ash edge ${(Math.max(0, state.edgeDistM) / 1000).toFixed(1)} km`;
    return `Sampled ${Math.floor(state.sampledSec)}/${state.needSec} s${state.inBand ? '' : ', off band'}`;
  },
};
