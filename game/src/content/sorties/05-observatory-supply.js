// Sortie 5: Observatory Supply. The black anvil stands over the crater: drop crates to the team on the
// Cinder Flats, check Wreck Sands for stragglers, and land on the lakeside sand before it closes.
export default {
  id: 'observatory-supply',
  order: 5,
  title: 'Observatory Supply',
  brief: 'The observatory will not leave the Cinder Flats. Fine. Drop them filters and water, sweep the beach, land at Tarn.',
  aircraft: 'orrin-longhaul',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'day',
  wind: { fromDeg: 270, kt: 12 },
  plume: { stage: 'black-anvil', clockStartMin: 0 },
  fuelL: 160,
  cargo: { name: 'filters and water', kg: 300 },
  payKr: 480,
  stages: [
    { goal: 'airdrop', title: 'Drop on the Cinder Flats', zone: { at: 'the-cinder-flats', radiusM: 120 }, crates: 3, maxAglM: 140, maxKt: 100 },
    { goal: 'low-pass', title: 'Sweep Wreck Sands', over: 'wreck-sands', maxAglM: 45, lengthM: 700 },
    { goal: 'precision-landing', title: 'Land at Tarn Shore', airfield: 'tarn-shore', maxSinkFpm: 420 },
  ],
  decisions: [{ kind: 'press-or-divert', alternate: 'ostrel-grass' }],
  debrief: {
    win: 'The observatory has water, the beach is empty, and the Longhaul is parked on the sand. Tidy.',
    lose: 'The observatory sends their regards by flare. Someone else will have to carry the water.',
  },
};
