// Refit: heated pitot probe. A probe with a heater coil that bakes ash and damp out of the airspeed line.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'heated-pitot-probe',
  name: 'Heated pitot probe',
  slot: 'avionics',
  costKr: 110,
  unlockSortie: 2,
  summary: 'Keeps the airspeed needle honest in the plume. Weighs next to nothing.',
  modify: { pitotHeat: true, emptyKgAdd: 2 },
};
