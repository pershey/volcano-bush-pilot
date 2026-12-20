// Refit: cropped tip panels. The outer half-metre of each wing sawn off and capped with a flat rib.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'cropped-tip-panels',
  name: 'Cropped tip panels',
  slot: 'airframe',
  costKr: 230,
  unlockSortie: 5,
  summary: 'Snaps into a bank and sheds a few kilos, but the shorter wing gives up sooner.',
  modify: { rollRateMul: 1.18, emptyKgAdd: -8, stallKtAdd: 3 },
};
