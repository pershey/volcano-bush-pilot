// Failure: oil-streaked windscreen. Too long at full throttle and the breather spits oil up the glass.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'oil-streaked-windscreen',
  name: 'Oil-streaked windscreen',
  part: 'windscreen',
  trigger: { kind: 'overboost', seconds: 30 },
  damage: 0.2,
  effect: { visibility: 0.45, powerMul: 0.9 },
  annunciator: 'SCREEN OIL',
  handling: 'A brown smear covers half the view ahead and the engine loses a little power.',
  remedy: 'Ease the throttle back and fly a long straight final, looking out the side window.',
};
