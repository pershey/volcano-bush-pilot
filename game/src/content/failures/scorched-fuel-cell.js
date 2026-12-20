// Failure: scorched fuel cell. Loitering low by the crater softens a tank seam until it weeps.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'scorched-fuel-cell',
  name: 'Scorched fuel cell',
  part: 'fuel-tank',
  trigger: { kind: 'crater-heat', withinM: 700, seconds: 11 },
  damage: 0.25,
  effect: { fuelLeakLph: 45 },
  annunciator: 'TANK SEAM',
  handling: 'Nothing changes in your hands, but the fuel gauge now falls twice as fast.',
  remedy: 'Do the sums again at once and fly straight to the nearest open strip.',
};
