// Goal: airdrop. Crates go out of the door one per press of the drop key and fall on a simple
// parabola: ground speed times fall time. A crate lands on target when it comes down inside the
// zone and was released low and slow enough. Cargo weight leaves the aircraft with every crate.
// Imports nothing: every helper comes in on the run object.
const FT = 0.3048;
const G = 9.81;
const MISS_PAY_MUL = 0.75;

/** The airdrop goal: release crates over a zone, low and slow, and count what lands inside. */
export default {
  id: 'airdrop',
  name: 'Airdrop',
  verb: 'Drop',
  summary: 'Cross the zone low and slow and press drop. Each crate falls ahead of the release point.',

  begin(stage, run) {
    const point = run.world.pointOf(stage.zone.at);
    return {
      zone: { x: point.x, z: point.z, y: point.groundM, radiusM: stage.zone.radiusM, name: point.name },
      crates: stage.crates,
      crateKg: Math.max(0, run.cargoKg ?? 0) / Math.max(1, stage.crates),
      dropped: 0,
      onTarget: 0,
      wide: 0,
      falling: [],
      lastResult: null,
      distM: Math.hypot(point.x - run.flight.pos.x, point.z - run.flight.pos.z),
      done: false,
      failed: null,
    };
  },

  step(state, stage, run, dt) {
    const flight = run.flight;
    const zone = state.zone;
    state.distM = Math.hypot(zone.x - flight.pos.x, zone.z - flight.pos.z);
    if (run.pilot && run.pilot.drop && state.dropped < state.crates && !flight.onGround) {
      const aglM = (flight.read.aglFt ?? 0) * FT;
      const kt = flight.read.kt ?? 0;
      const fallSec = Math.sqrt((2 * Math.max(aglM, 0)) / G);
      const landX = flight.pos.x + flight.vel.x * fallSec;
      const landZ = flight.pos.z + flight.vel.z * fallSec;
      const offM = Math.hypot(landX - zone.x, landZ - zone.z);
      let reason = null;
      if (aglM > stage.maxAglM) reason = `released ${Math.round((aglM - stage.maxAglM) / FT)} ft too high`;
      else if (kt > stage.maxKt) reason = `released ${Math.round(kt - stage.maxKt)} kt too fast`;
      else if (offM > zone.radiusM) reason = `landed ${Math.round(offM - zone.radiusM)} m outside`;
      state.dropped += 1;
      state.falling.push({ n: state.dropped, leftSec: fallSec, x: landX, z: landZ, offM: Math.round(offM), hit: reason === null, reason });
      const kg = Math.min(state.crateKg, Math.max(0, run.cargoKg ?? 0));
      run.cargoKg = Math.max(0, (run.cargoKg ?? 0) - kg);
      flight.cargoKg = Math.max(0, (flight.cargoKg ?? 0) - kg);
    }
    // Crates report when they reach the ground, so the radio call matches what the pilot sees.
    for (const crate of state.falling) crate.leftSec -= dt;
    while (state.falling.length && state.falling[0].leftSec <= 0) {
      const crate = state.falling.shift();
      const data = { crate: crate.n, of: state.crates, offM: crate.offM, reason: crate.reason, x: crate.x, z: crate.z };
      if (crate.hit) {
        state.onTarget += 1;
        run.tools.push('crate-on-target', data);
      } else {
        state.wide += 1;
        run.tools.push('crate-wide', data);
      }
      state.lastResult = crate.hit ? `CRATE ${crate.n} ON TARGET` : `CRATE ${crate.n} ${crate.reason.toUpperCase()}`;
    }
    if (state.dropped >= state.crates && state.falling.length === 0 && !state.done) {
      state.done = true;
      if (state.onTarget === 0) {
        const before = run.payKr ?? 0;
        run.payKr = Math.round(before * MISS_PAY_MUL);
        if (run.payNotes) run.payNotes.push(`No crate on the ${zone.name} zone: ${before} -> ${run.payKr} kr`);
      }
    }
  },

  targets(state, stage) {
    return [{
      kind: 'zone',
      x: state.zone.x,
      y: state.zone.y,
      z: state.zone.z,
      radiusM: state.zone.radiusM,
      headingDeg: 0,
      label: `DROP ZONE ${state.zone.name.toUpperCase()}`.slice(0, 32),
      status: state.done ? 'done' : 'next',
      maxAglM: stage.maxAglM,
      maxKt: stage.maxKt,
      cratesLeft: state.crates - state.dropped,
    }];
  },

  checklist(state, stage) {
    const lines = [
      { text: `CRATES ON TARGET ${state.onTarget} OF ${state.crates}`, done: state.done && state.onTarget > 0 },
      { text: `RELEASE UNDER ${Math.round(stage.maxAglM / FT / 10) * 10} FT AGL`, done: false },
      { text: `RELEASE UNDER ${stage.maxKt} KT`, done: false },
    ];
    if (state.lastResult) lines.push({ text: state.lastResult.slice(0, 40), done: state.lastResult.endsWith('ON TARGET') });
    return lines;
  },

  progress(state) {
    if (state.dropped >= state.crates) return `${state.onTarget}/${state.crates} on target`;
    return `${state.crates - state.dropped} to drop, zone ${(state.distM / 1000).toFixed(1)} km`;
  },
};
