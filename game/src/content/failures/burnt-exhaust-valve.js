// Failure: burnt exhaust valve. Far too long with the throttle firewalled and a valve edge burns away.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'burnt-exhaust-valve',
  name: 'Burnt exhaust valve',
  part: 'engine',
  trigger: { kind: 'overboost', seconds: 60 },
  damage: 0.35,
  effect: { powerMul: 0.82, vibration: 0.35 },
  annunciator: 'EXH VALVE',
  handling: 'One cylinder misses, the engine shakes and full power is a fifth short.',
  remedy: 'Bring the throttle back to cruise and climb in gentle steps, not all at once.',
};
