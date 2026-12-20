// Sortie 11: Into the Anvil. The last sample the observatory needs comes from deep in the long dark.
// Climb over the saddle, sample high, and glide home to Hask when the ash finally chokes the engine.
export default {
  id: 'into-the-anvil',
  order: 11,
  title: 'Into the Anvil',
  brief: 'One more sample, from the top of the plume. The engine will not like it. Know your glide to Hask before you go in.',
  aircraft: 'varn-cinderjack',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'dusk',
  wind: { fromDeg: 150, kt: 20 },
  plume: { stage: 'long-dark', clockStartMin: 2 },
  fuelL: 110,
  cargo: { name: 'sample pods', kg: 90 },
  payKr: 850,
  stages: [
    { goal: 'ferry-climb', title: 'Climb to the saddle', to: 'saddle-relay-mast', minAltM: 1300 },
    { goal: 'plume-sample', title: 'Sample the anvil top', seconds: 20, minAltM: 950, maxAltM: 1400 },
    { goal: 'dead-stick', title: 'Glide into Hask Strip', airfield: 'hask-strip' },
  ],
  decisions: [{ kind: 'sample-deeper-or-leave' }, { kind: 'jettison-or-carry' }],
  debrief: {
    win: 'Engine dead, pods full, wheels on gravel. The observatory says the sample settles the forecast.',
    lose: 'The glide came up short. The samples were good, which is small comfort on a ridge.',
  },
};
