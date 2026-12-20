// Refit: sealed ignition harness. Braided, grit-proof leads and shielded plugs so ash cannot short a magneto.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'sealed-ignition-harness',
  name: 'Sealed ignition harness',
  slot: 'engine',
  costKr: 420,
  unlockSortie: 7,
  summary: 'Fewer misfires in the plume and a crisper spark. All that shielding is not light.',
  modify: { ashResist: 0.25, powerMul: 1.03, emptyKgAdd: 11 },
};
