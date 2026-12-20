// Decision: refuel or turn around. Offered while stopped on the strip during a medevac pickup. The
// ground crew can hand-pump forty litres, but the ash clock keeps running while they do it; turning
// around keeps the time and flies on what is in the tanks.
// Imports nothing: the numbers come from the run.
const REFUEL_L = 40;
const REFUEL_SEC = 45;
const KM_PER_NM = 1.852;

/** The refuel-or-turnaround decision. */
export default {
  id: 'refuel-or-turnaround',
  title: 'Refuel or turn around',
  question: 'The crew has a drum and a hand pump. Top up?',
  maxOffers: 1,

  offerWhen(run) {
    const state = pickupState(run);
    return Boolean(state && state.stopped && !state.done && run.flight.onGround);
  },

  // The crew can still pump after the patients are aboard, but not once the wheels are off the ground.
  withdrawWhen(run) {
    return !run.flight.onGround || run.flight.crashed;
  },

  options(run) {
    const add = fuelToAdd(run);
    const fuelL = Math.floor(run.flight.fuelL);
    const left = run.tools.closesInSec(groundFieldId(run));
    return [
      {
        label: 'REFUEL',
        consequence: `+${add} L to ${fuelL + add} L. Ash runs ${REFUEL_SEC} s on; strip ${run.tools.formatClock(left)} -> ${run.tools.formatClock(Math.max(0, left - REFUEL_SEC))}.`,
      },
      { label: 'TURN AROUND', consequence: `Go now on ${fuelL} L: about ${rangeKm(run, fuelL)} km of range.` },
    ];
  },

  take(run, params, index) {
    if (index !== 0 || !run.flight.onGround) return;
    const add = fuelToAdd(run);
    run.flight.fuelL += add;
    if (run.clock) run.clock.elapsedSec = (run.clock.elapsedSec ?? 0) + REFUEL_SEC;
    if (run.payNotes && add > 0) run.payNotes.push(`Hand-pumped ${add} L on the ground`);
  },

  autoPick(run) {
    const left = run.tools.closesInSec(groundFieldId(run));
    const mission = run.mission;
    const after = mission ? mission.stages.find((stage) => stage.status !== 'done' && stage.def.goal !== 'medevac-pickup') : null;
    const nextField = after && after.def.airfield ? run.world.pointOf(after.def.airfield) : null;
    const needL = nextField ? run.tools.fuelToReachL(nextField) : 0;
    // Refuel only when the tanks are short for the next leg and the strip can spare the time.
    return needL * 1.3 > run.flight.fuelL && left > REFUEL_SEC + 60 ? 0 : 1;
  },
};

function pickupState(run) {
  const mission = run.mission;
  if (!mission || mission.done || mission.failed) return null;
  const stage = mission.stages[mission.stageIndex];
  if (!stage || stage.def.goal !== 'medevac-pickup' || !stage.state) return null;
  return stage.state;
}

// The strip the aircraft is sitting on: the last medevac stage that has begun.
function groundFieldId(run) {
  const stages = run.mission ? run.mission.stages : [];
  for (let i = stages.length - 1; i >= 0; i--) {
    if (stages[i].def.goal === 'medevac-pickup' && stages[i].state) return stages[i].state.airfieldId;
  }
  return null;
}

function fuelToAdd(run) {
  const spec = run.spec ?? run.flight.spec ?? {};
  const max = spec.maxFuelL ?? run.flight.fuelL + REFUEL_L;
  return Math.max(0, Math.floor(Math.min(REFUEL_L, max - run.flight.fuelL)));
}

// Still-air range on the given fuel at cruise burn and cruise speed.
function rangeKm(run, fuelL) {
  const spec = run.spec ?? run.flight.spec ?? {};
  const burn = (spec.burnLphCruise ?? 60) * ((run.flight.mods && run.flight.mods.burnMul) || 1) + ((run.flight.mods && run.flight.mods.fuelLeakLph) || 0);
  const hours = fuelL / Math.max(1, burn);
  return Math.round(hours * (spec.cruiseKt ?? 100) * KM_PER_NM);
}
