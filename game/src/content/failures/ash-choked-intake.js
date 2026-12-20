// Failure: ash-choked intake. Flying inside the plume packs the air filter with grit and the engine sags.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'ash-choked-intake',
  name: 'Ash-choked intake',
  part: 'engine',
  trigger: { kind: 'ash-exposure', seconds: 18 },
  damage: 0.3,
  effect: { powerMul: 0.78, vibration: 0.25 },
  annunciator: 'INTAKE ASH',
  handling: 'Power sags by a fifth and the climb goes with it.',
  remedy: 'Leave the plume and hold a steady 70% throttle; do not slam it open.',
};
