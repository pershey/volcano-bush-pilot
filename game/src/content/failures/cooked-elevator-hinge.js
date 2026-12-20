// Failure: cooked elevator hinge. Heat off the crater bakes the grease out and the hinge binds.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'cooked-elevator-hinge',
  name: 'Cooked elevator hinge',
  part: 'elevator',
  trigger: { kind: 'crater-heat', withinM: 900, seconds: 8 },
  damage: 0.3,
  effect: { pitchAuthMul: 0.65, vibration: 0.15 },
  annunciator: 'ELEV HINGE',
  handling: 'The nose answers late and only partway, so the flare runs short.',
  remedy: 'Fly a flatter, faster approach and start the flare early with power.',
};
