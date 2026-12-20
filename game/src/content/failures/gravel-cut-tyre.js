// Failure: gravel-cut tyre. Running fast across the rough beside the strip slices a tyre on loose stone.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'gravel-cut-tyre',
  name: 'Gravel-cut tyre',
  part: 'gear',
  trigger: { kind: 'rough-field', kt: 64 },
  damage: 0.2,
  effect: { brakeMul: 0.6, dragAdd: 0.006 },
  annunciator: 'TYRE CUT',
  handling: 'The flat tyre drags a little in the air and the brakes barely bite on the ground.',
  remedy: 'Land slow at the very start of the longest strip and let it roll out.',
};
