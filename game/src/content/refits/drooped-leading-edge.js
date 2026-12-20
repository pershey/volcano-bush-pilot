// Refit: drooped leading edge. A bent-aluminium cuff riveted along the front of the wing.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'drooped-leading-edge',
  name: 'Drooped leading edge',
  slot: 'airframe',
  costKr: 340,
  unlockSortie: 2,
  summary: 'Flies slower before it stalls and lands shorter, but cruises a few knots down.',
  modify: { liftMul: 1.05, stallKtAdd: -4, dragMul: 1.04 },
};
