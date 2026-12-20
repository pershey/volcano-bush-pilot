// Refit: sprung steel legs. One-piece leaf-spring gear legs forged at the Hask yard, near unbreakable.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'sprung-steel-legs',
  name: 'Sprung steel legs',
  slot: 'gear',
  costKr: 360,
  unlockSortie: 8,
  summary: 'Shrugs off a heavy arrival that would fold the old gear. Steel is heavy.',
  modify: { gearStrengthMul: 1.4, emptyKgAdd: 22 },
};
