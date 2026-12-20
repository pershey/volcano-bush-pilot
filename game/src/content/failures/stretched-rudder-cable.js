// Failure: stretched rudder cable. A savage pull loads the tail and the rudder cable stretches slack.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'stretched-rudder-cable',
  name: 'Stretched rudder cable',
  part: 'rudder',
  trigger: { kind: 'over-g', g: 4.2 },
  damage: 0.25,
  effect: { yawAuthMul: 0.7 },
  annunciator: 'RUDDER CABLE',
  handling: 'The pedals go soft at the start of their travel and the nose swings late.',
  remedy: 'Lead every pedal input early and pick a strip with the wind down the runway.',
};
