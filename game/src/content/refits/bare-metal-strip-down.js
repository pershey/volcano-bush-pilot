// Refit: bare-metal strip-down. Paint, linings, root fairings and the cabin heater all come out.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'bare-metal-strip-down',
  name: 'Bare-metal strip-down',
  slot: 'airframe',
  costKr: 380,
  unlockSortie: 7,
  summary: 'Nearly thirty kilos lighter. Without the root fairings the wing lets go a little earlier.',
  modify: { emptyKgAdd: -28, stallKtAdd: 2 },
};
