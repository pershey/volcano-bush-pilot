// Refit: ferry tank cradle. A welded frame in the cabin holding a long-range drum and its own pump.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'ferry-tank-cradle',
  name: 'Ferry tank cradle',
  slot: 'tanks',
  costKr: 580,
  unlockSortie: 9,
  summary: 'Over a hundred litres more for the far side of the plume. Heavy, and it stalls heavy.',
  modify: { maxFuelLAdd: 110, emptyKgAdd: 38, stallKtAdd: 2 },
};
