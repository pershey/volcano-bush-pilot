// Refit: exhaust temperature gauge. A probe in the stack and a needle that shows exactly how lean you dare go.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'exhaust-temp-gauge',
  name: 'Exhaust temperature gauge',
  slot: 'avionics',
  costKr: 170,
  unlockSortie: 4,
  summary: 'Lean by the needle, not by ear, and save fuel. Run that lean and the climb goes soft.',
  modify: { burnMul: 0.94, powerMul: 0.98, emptyKgAdd: 3 },
};
