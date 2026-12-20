// Refit: cabin bladder cell. A rubber fuel bag strapped behind the seats where the mail used to go.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'cabin-bladder-cell',
  name: 'Cabin bladder cell',
  slot: 'tanks',
  costKr: 130,
  unlockSortie: 1,
  summary: 'Forty litres more, cheap and clean. Smells of fuel all the way home.',
  modify: { maxFuelLAdd: 40, emptyKgAdd: 8 },
};
