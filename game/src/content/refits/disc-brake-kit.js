// Refit: disc brake kit. Twin-piston discs in place of the old drums.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'disc-brake-kit',
  name: 'Disc brake kit',
  slot: 'gear',
  costKr: 190,
  unlockSortie: 2,
  summary: 'Stops in half the distance on a short strip. A few kilos heavier.',
  modify: { brakeMul: 1.5, emptyKgAdd: 7 },
};
