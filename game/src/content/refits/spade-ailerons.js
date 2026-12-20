// Refit: spade ailerons. Little balance paddles hung under each aileron to lighten the stick.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'spade-ailerons',
  name: 'Spade ailerons',
  slot: 'airframe',
  costKr: 260,
  unlockSortie: 4,
  summary: 'Rolls a fifth quicker and the nose answers sooner; the paddles add a touch of drag.',
  modify: { rollRateMul: 1.2, pitchRateMul: 1.05, dragMul: 1.01 },
};
