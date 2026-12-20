// Refit: wingtip tanks. Two teardrop tanks bolted to the tips, plumbed into the main feed.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'wingtip-tanks',
  name: 'Wingtip tanks',
  slot: 'tanks',
  costKr: 420,
  unlockSortie: 3,
  summary: 'Eighty more litres for the long legs; heavier and draggier even when empty.',
  modify: { maxFuelLAdd: 80, emptyKgAdd: 24, dragMul: 1.03 },
};
