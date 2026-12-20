// Failure: unported fuel pickup. Low tanks and a steep bank slosh the fuel away from the outlet.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'unported-fuel-pickup',
  name: 'Unported fuel pickup',
  part: 'fuel-tank',
  trigger: { kind: 'fuel-starve', belowL: 14, bankDeg: 45 },
  damage: 0.25,
  effect: { powerMul: 0.55, vibration: 0.3, fuelLeakLph: 20 },
  annunciator: 'FUEL PICKUP',
  handling: 'The engine coughs and surges, and a cracked fitting now weeps fuel.',
  remedy: 'Roll wings level, keep turns shallow and land at the nearest open strip.',
};
