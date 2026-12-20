// Failure: rudder flutter. Past the redline the rudder starts to buzz and shakes its hinges loose.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'rudder-flutter',
  name: 'Rudder flutter',
  part: 'rudder',
  trigger: { kind: 'overspeed', kt: 12, seconds: 4 },
  damage: 0.4,
  effect: { yawAuthMul: 0.55, vibration: 0.4 },
  annunciator: 'RUDDER FLUT',
  handling: 'The tail buzzes and the rudder pedals barely swing the nose.',
  remedy: 'Slow down at once and land into the wind so you need little rudder.',
};
