// Failure: wrinkled left wing skin. One pull too many and the skin behind the spar buckles.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'wrinkled-left-wing',
  name: 'Wrinkled left wing',
  part: 'left-wing',
  trigger: { kind: 'over-g', g: 3.9 },
  damage: 0.35,
  effect: { liftMul: 0.9, rollBias: -0.15, dragAdd: 0.008 },
  annunciator: 'L WING SKIN',
  handling: 'The left wing lifts less, so the aircraft keeps rolling left and stalls a few knots early.',
  remedy: 'Hold a little right stick, fly the approach ten knots faster and keep the turns gentle.',
};
