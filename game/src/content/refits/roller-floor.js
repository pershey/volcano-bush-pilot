// Refit: roller floor. Steel rails and rollers so crates slide in, lash down and leave in a hurry.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'roller-floor',
  name: 'Roller floor',
  slot: 'cargo',
  costKr: 280,
  unlockSortie: 3,
  summary: 'Rated for more cargo, at the cost of the rails themselves.',
  modify: { payloadKgAdd: 120, emptyKgAdd: 18 },
};
