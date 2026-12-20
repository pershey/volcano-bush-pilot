// Goal: ring gates. A chain of hoops standing over named places, flown in order. Each hoop faces the
// line from the previous point (the first from where the aircraft was when the stage began), so the
// chain reads as a route. Crossing a hoop's plane clears it inside the radius and misses it outside.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;

/** The ring-gates goal: hoops in order, cleared or missed, never a failure on its own. */
export default {
  id: 'ring-gates',
  name: 'Ring Gates',
  verb: 'Thread',
  summary: 'Fly through each hoop in order. A hoop passed outside its rim counts as missed and the route goes on.',

  begin(stage, run) {
    let prev = { x: run.flight.pos.x, z: run.flight.pos.z };
    const gates = stage.gates.map((gate, i) => {
      const point = run.world.pointOf(gate.at);
      const headingDeg = ((Math.atan2(point.x - prev.x, -(point.z - prev.z)) * 180) / Math.PI + 360) % 360;
      prev = { x: point.x, z: point.z };
      return {
        n: i + 1,
        name: point.name,
        x: point.x,
        z: point.z,
        y: point.groundM + gate.altM,
        radiusM: gate.radiusM,
        headingDeg,
        result: null,
      };
    });
    const first = gates[0];
    return {
      gates,
      index: 0,
      cleared: 0,
      missed: 0,
      lastSide: first ? sideOf(first, run.flight.pos) : 0,
      lastPos: { x: run.flight.pos.x, y: run.flight.pos.y, z: run.flight.pos.z },
      distM: first ? Math.hypot(first.x - run.flight.pos.x, first.z - run.flight.pos.z) : 0,
      lastMissM: null,
      done: gates.length === 0,
      failed: null,
    };
  },

  step(state, stage, run) {
    const pos = run.flight.pos;
    const gate = state.gates[state.index];
    if (!gate || state.done) return;
    const side = sideOf(gate, pos);
    if (state.lastSide < 0 && side >= 0) {
      // Interpolate the crossing point between last frame and this one.
      const t = state.lastSide / (state.lastSide - side || -1);
      const cx = state.lastPos.x + (pos.x - state.lastPos.x) * t;
      const cy = state.lastPos.y + (pos.y - state.lastPos.y) * t;
      const cz = state.lastPos.z + (pos.z - state.lastPos.z) * t;
      const rad = (gate.headingDeg * Math.PI) / 180;
      const across = (cx - gate.x) * Math.cos(rad) + (cz - gate.z) * Math.sin(rad);
      const offM = Math.hypot(across, cy - gate.y);
      const data = { gate: gate.n, of: state.gates.length, name: gate.name, offM: Math.round(offM) };
      if (offM <= gate.radiusM) {
        gate.result = 'cleared';
        state.cleared += 1;
        run.tools.push('gate-cleared', data);
      } else {
        gate.result = 'missed';
        state.missed += 1;
        state.lastMissM = Math.round(offM - gate.radiusM);
        run.tools.push('gate-missed', data);
      }
      state.index += 1;
      const next = state.gates[state.index];
      state.lastSide = next ? sideOf(next, pos) : 0;
      if (!next) state.done = true;
    } else {
      state.lastSide = side;
    }
    state.lastPos = { x: pos.x, y: pos.y, z: pos.z };
    const aim = state.gates[state.index];
    state.distM = aim ? Math.hypot(aim.x - pos.x, aim.z - pos.z) : 0;
  },

  targets(state) {
    return state.gates.map((gate, i) => ({
      kind: 'ring',
      x: gate.x,
      y: gate.y,
      z: gate.z,
      radiusM: gate.radiusM,
      headingDeg: gate.headingDeg,
      label: `GATE ${gate.n} ${gate.name.toUpperCase()}`.slice(0, 32),
      status: i < state.index ? 'done' : i === state.index ? 'next' : 'later',
      result: gate.result,
      altM: gate.y,
    }));
  },

  checklist(state) {
    const total = state.gates.length;
    const lines = [{ text: `GATE ${Math.min(state.cleared, total)} OF ${total} CLEARED`, done: state.cleared === total }];
    const aim = state.gates[state.index];
    if (aim) lines.push({ text: `GATE ${aim.n} AT ${Math.round(aim.y / FT / 10) * 10} FT`, done: false });
    if (state.missed > 0) lines.push({ text: `${state.missed} GATE${state.missed > 1 ? 'S' : ''} MISSED`, done: false });
    return lines;
  },

  progress(state) {
    const aim = state.gates[state.index];
    if (!aim) return `${state.cleared}/${state.gates.length} gates clear`;
    return `Gate ${aim.n}/${state.gates.length}, ${(state.distM / 1000).toFixed(1)} km`;
  },
};

// Signed metres along the gate's facing direction: negative before the hoop, positive past it.
function sideOf(gate, pos) {
  const rad = (gate.headingDeg * Math.PI) / 180;
  return (pos.x - gate.x) * Math.sin(rad) + (pos.z - gate.z) * -Math.cos(rad);
}
