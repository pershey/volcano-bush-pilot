// Failure: popped wing rivets. Well past the redline the right wing skin flexes and the rivets let go.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'popped-wing-rivets',
  name: 'Popped wing rivets',
  part: 'right-wing',
  trigger: { kind: 'overspeed', kt: 20, seconds: 6 },
  damage: 0.3,
  effect: { dragAdd: 0.015, rollBias: 0.12 },
  annunciator: 'R WING RIVET',
  handling: 'The loose skin drags and the aircraft keeps leaning into the right wing.',
  remedy: 'Throttle back, hold a touch of left stick and keep well under the redline.',
};
