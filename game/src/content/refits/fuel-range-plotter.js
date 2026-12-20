// Refit: fuel range plotter. A flow meter wired to the map that draws how far the fuel will carry you.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'fuel-range-plotter',
  name: 'Fuel range plotter',
  slot: 'avionics',
  costKr: 240,
  unlockSortie: 4,
  summary: 'Draws your range on the map so bingo fuel is never a guess.',
  modify: { rangeRing: true, emptyKgAdd: 4 },
};
