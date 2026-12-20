// Refit: lean mixture kit. Smaller jets and a mixture stop the mechanic swears by.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'lean-mixture-kit',
  name: 'Lean mixture kit',
  slot: 'engine',
  costKr: 150,
  unlockSortie: 1,
  summary: 'Burns an eighth less fuel; the engine feels it on the climb.',
  modify: { burnMul: 0.88, powerMul: 0.96 },
};
