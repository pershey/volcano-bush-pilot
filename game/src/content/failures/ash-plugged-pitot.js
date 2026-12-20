// Failure: ash-plugged pitot. Grit packs the pitot tube and the airspeed needle starts lying.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'ash-plugged-pitot',
  name: 'Ash-plugged pitot',
  part: 'pitot',
  trigger: { kind: 'ash-exposure', seconds: 12 },
  damage: 0.2,
  effect: { asiErrorKt: -22 },
  annunciator: 'PITOT ASH',
  handling: 'The airspeed reads about twenty knots low, so you will be faster than you think.',
  remedy: 'Fly by attitude and power you know, and add nothing for the low needle on final.',
};
