// Refit: pressure-fed carburettor. A sealed float bowl and a pump that meters fuel exactly, climb or cruise.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'pressure-fed-carburettor',
  name: 'Pressure-fed carburettor',
  slot: 'engine',
  costKr: 760,
  unlockSortie: 10,
  summary: 'More power and less fuel at once. Costs a season of pay and a heavy pump on the firewall.',
  modify: { powerMul: 1.05, burnMul: 0.94, emptyKgAdd: 16 },
};
