// Failure: ash-frosted windscreen. A long stay in the plume sandblasts the glass to a milky frost.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'ash-frosted-windscreen',
  name: 'Ash-frosted windscreen',
  part: 'windscreen',
  trigger: { kind: 'ash-exposure', seconds: 55 },
  damage: 0.2,
  effect: { visibility: 0.55 },
  annunciator: 'SCREEN FROST',
  handling: 'The glass goes milky, so the runway only shows itself late on final.',
  remedy: 'Line up from far out on the instruments and look for the strip edges, not the numbers.',
};
