// Refit: balloon tyres. Fat low-pressure tyres and longer oleos for basalt, sand and ruts.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'tundra-tyres',
  name: 'Balloon tyres',
  slot: 'gear',
  costKr: 300,
  unlockSortie: 3,
  summary: 'Takes a firm arrival and a rough strip in its stride; the big wheels cost cruise speed.',
  modify: { gearStrengthMul: 1.25, brakeMul: 1.15, dragMul: 1.03 },
};
