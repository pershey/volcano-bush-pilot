// Refit: sevenfold cylinder heads. Machined at the Hask foundry with more fins and a tighter chamber.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'sevenfold-heads',
  name: 'Sevenfold cylinder heads',
  slot: 'engine',
  costKr: 480,
  unlockSortie: 3,
  summary: 'A solid shove of extra power, paid for in weight on the nose.',
  modify: { powerMul: 1.12, emptyKgAdd: 14 },
};
