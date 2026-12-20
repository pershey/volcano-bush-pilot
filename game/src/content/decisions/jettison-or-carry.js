// Decision: jettison or carry. Offered when the engine is hurt, or when the aircraft has been at full
// throttle for eight seconds and still cannot climb 200 fpm, as long as there is cargo worth dumping.
// Jettisoning makes the aircraft lighter at once and costs forty percent of the pay.
// Imports nothing: the numbers come from the run.
const MIN_CARGO_KG = 40;
const HEAVY_SEC = 8;
const WEAK_CLIMB_FPM = 200;
const HURT_POWER = 0.9;
const JETTISON_PAY_MUL = 0.6;
const KG_PER_PATIENT = 80;

/** The jettison-or-carry decision. */
export default {
  id: 'jettison-or-carry',
  title: 'Jettison or carry',
  question: 'She will not climb with this load. Lighten her?',
  maxOffers: 1,

  offerWhen(run, params) {
    const memo = memoOf(params);
    const flight = run.flight;
    // Seconds since the last look; capped so a gap while another decision was open does not count.
    const dt = Math.min(0.25, Math.max(0, (run.timeSec ?? 0) - (memo.lastSec ?? run.timeSec ?? 0)));
    memo.lastSec = run.timeSec ?? 0;
    const flatOut = !flight.onGround && (flight.throttle ?? 0) >= 0.95 && (flight.read.vsFpm ?? 0) < WEAK_CLIMB_FPM;
    memo.heavySec = flatOut ? (memo.heavySec ?? 0) + dt : 0;
    const hurt = Boolean(flight.mods && flight.mods.powerMul < HURT_POWER);
    if (flight.onGround || flight.crashed) return false;
    return (hurt || memo.heavySec >= HEAVY_SEC) && dumpableKg(run) >= MIN_CARGO_KG;
  },

  options(run) {
    const kg = Math.round(dumpableKg(run));
    const pay = run.payKr ?? 0;
    const flight = run.flight;
    const powerPct = Math.round(((flight.mods && flight.mods.powerMul) || 1) * 100);
    return [
      { label: 'JETTISON', consequence: `Drop ${kg} kg now. Pay ${pay} -> ${Math.round(pay * JETTISON_PAY_MUL)} kr.` },
      { label: 'CARRY', consequence: `Keep all ${kg} kg on ${powerPct}% power, climbing ${Math.round(flight.read.vsFpm ?? 0)} fpm.` },
    ];
  },

  take(run, params, index) {
    if (index !== 0) return;
    const kg = dumpableKg(run);
    run.cargoKg = Math.max(0, (run.cargoKg ?? 0) - kg);
    run.flight.cargoKg = Math.max(0, (run.flight.cargoKg ?? 0) - kg);
    const before = run.payKr ?? 0;
    run.payKr = Math.round(before * JETTISON_PAY_MUL);
    if (run.payNotes) run.payNotes.push(`Jettisoned ${Math.round(kg)} kg: ${before} -> ${run.payKr} kr`);
  },

  autoPick(run) {
    const hurt = run.flight.mods && run.flight.mods.powerMul < 0.75;
    return hurt || (run.flight.read.vsFpm ?? 0) < 0 ? 0 : 1;
  },
};

function memoOf(params) {
  params.memo = params.memo ?? {};
  return params.memo;
}

// Cargo that can go out of the door: everything except patients already aboard.
function dumpableKg(run) {
  const mission = run.mission;
  let patientsKg = 0;
  if (mission) {
    for (const stage of mission.stages) {
      if (stage.def.goal === 'medevac-pickup' && stage.state && stage.state.loaded) patientsKg += stage.state.patients * KG_PER_PATIENT;
    }
  }
  return Math.max(0, (run.cargoKg ?? 0) - patientsKg);
}
