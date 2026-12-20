// Fuel planning: fuel that turns a sortie into decisions. The plan measures what the engine is really
// burning, works out how far that takes the aircraft, and keeps one sum in front of the pilot:
// fuel on board, minus fuel to reach the strip, equals what is left against the reserve. When that sum
// goes short the plan calls bingo, then reserve, then dry tanks, and each call is a choice to make:
// press on, divert, lean the power back, or drop the load. Imports nothing.

export const FUEL_RULES = { reserveMinutes: 8, smoothingSec: 4, slowestPlanKt: 55 };

/** A plan for one aircraft: the reserve it must land with, from its cruise burn. */
export function createFuelPlan(spec) {
  return {
    reserveL: Math.round((spec.burnLphCruise * FUEL_RULES.reserveMinutes) / 60),
    maxFuelL: spec.maxFuelL,
    lastFuelL: null,
    burnLph: spec.burnLphCruise * 0.75,
    remainingL: 0,
    enduranceMin: 0,
    rangeKm: 0,
    neededL: 0,
    marginL: 0,
    state: 'OK',
    line: '',
    verdict: '',
    called: { bingo: false, reserve: false, out: false },
    events: [],
  };
}

/** Refresh the plan for this frame. route = { toStripM, stripName }: the distance still to fly to land. */
export function planFuel(plan, flight, route, dt) {
  plan.events.length = 0;
  const fuelL = flight.fuelL;
  if (plan.lastFuelL === null) plan.lastFuelL = fuelL;
  if (dt > 0 && flight.engineOn) {
    const instantLph = ((plan.lastFuelL - fuelL) / dt) * 3600;
    if (instantLph >= 0 && instantLph < 2000) plan.burnLph += (instantLph - plan.burnLph) * Math.min(1, dt / FUEL_RULES.smoothingSec);
  }
  plan.lastFuelL = fuelL;
  const planKt = Math.max(flight.read.groundKt ?? 0, FUEL_RULES.slowestPlanKt);
  const burn = Math.max(plan.burnLph, 1);
  plan.remainingL = fuelL;
  plan.enduranceMin = (fuelL / burn) * 60;
  plan.rangeKm = (plan.enduranceMin / 60) * planKt * 1.852;
  const hoursToStrip = route.toStripM / 1852 / planKt;
  plan.neededL = hoursToStrip * burn;
  plan.marginL = fuelL - plan.neededL;
  plan.state = fuelL <= 0.01 ? 'DRY' : plan.marginL < 0 ? 'SHORT' : plan.marginL < plan.reserveL ? 'RESERVE' : plan.marginL < plan.reserveL * 2 ? 'BINGO' : 'OK';
  plan.verdict = fuelVerdict(plan);
  // Under ten litres the sum is shown to a tenth, so a short hop to the strip never reads as "0 L".
  // The margin shown is the difference of the two figures shown, so the line always adds up as read.
  const fine = plan.neededL < 10;
  const litres = (value) => (fine ? value.toFixed(1) : String(Math.round(value)));
  const shownFuel = Number(litres(fuelL));
  const shownNeeded = Number(litres(plan.neededL));
  plan.line = `${litres(shownFuel)} L \u2212 ${litres(shownNeeded)} L TO ${route.stripName} = ${litres(shownFuel - shownNeeded)} L`;
  callOnce(plan, 'bingo', plan.state === 'BINGO' || plan.state === 'RESERVE' || plan.state === 'SHORT', 'fuel-bingo');
  callOnce(plan, 'reserve', plan.state === 'RESERVE' || plan.state === 'SHORT', 'fuel-reserve');
  callOnce(plan, 'out', plan.state === 'DRY', 'fuel-out');
  return plan;
}

/** What the sum means: the margin set against the line it has crossed, and what to do about it. */
export function fuelVerdict(plan) {
  const margin = Math.round(plan.marginL);
  const bingoL = plan.reserveL * 2;
  if (plan.state === 'DRY') return 'TANKS DRY \u2192 GLIDE TO A STRIP';
  if (plan.state === 'SHORT') return `${margin} L SHORT \u2192 WILL NOT REACH: DIVERT`;
  if (plan.state === 'RESERVE') return `${margin} L < RESERVE ${plan.reserveL} L \u2192 LAND NOW`;
  if (plan.state === 'BINGO') return `${margin} L < BINGO ${bingoL} L \u2192 TURN FOR THE STRIP`;
  return `${margin} L \u2265 BINGO ${bingoL} L \u2192 FUEL OK`;
}

/** Litres needed to fly a distance at the current burn and speed: what a divert or a go-around costs. */
export function fuelForDistanceL(plan, flight, distanceM) {
  const planKt = Math.max(flight.read.groundKt ?? 0, FUEL_RULES.slowestPlanKt);
  return (distanceM / 1852 / planKt) * Math.max(plan.burnLph, 1);
}

/** Litres burned in a number of seconds at the current burn: what waiting or circling costs. */
export function fuelForSecondsL(plan, seconds) {
  return (Math.max(plan.burnLph, 1) * seconds) / 3600;
}

/** How far the aircraft glides from here with the engine out, for the dead-stick decision. */
export function glideRangeKm(flight) {
  const ratio = 8.5 - 2.5 * (flight.flaps ?? 0);
  return ((flight.read.aglFt ?? 0) * 0.3048 * ratio) / 1000;
}

function callOnce(plan, key, condition, type) {
  if (condition && !plan.called[key]) {
    plan.called[key] = true;
    plan.events.push({ type, fuelL: plan.remainingL, marginL: plan.marginL });
  }
}
