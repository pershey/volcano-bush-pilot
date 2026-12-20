// Refit: radar altimeter set. A box that pings the ground and reads your real height above it.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'radar-altimeter-set',
  name: 'Radar altimeter set',
  slot: 'avionics',
  costKr: 520,
  unlockSortie: 5,
  summary: 'Shows true height over the ground for low passes and drops; adds wiring weight.',
  modify: { radarAltimeter: true, emptyKgAdd: 11 },
};
