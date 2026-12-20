// Refit: cyclone ash filter. A spun-steel separator ahead of the intake that throws grit clear of the engine.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'cyclone-ash-filter',
  name: 'Cyclone ash filter',
  slot: 'engine',
  costKr: 260,
  unlockSortie: 2,
  summary: 'Halves ash damage to the engine for a little weight and a little power.',
  modify: { ashResist: 0.5, emptyKgAdd: 9, powerMul: 0.98 },
};
