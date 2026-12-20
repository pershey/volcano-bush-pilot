// Sortie 7: First Ash Sample. The Cinderjack's first job: climb over Hask Ridge, hold inside the plume
// edge long enough to fill the sample pods, then land on the ridge shelf before the ash shuts it.
export default {
  id: 'first-ash-sample',
  order: 7,
  title: 'First Ash Sample',
  brief: 'The observatory needs ash from inside the plume edge. The Cinderjack can take it. Can you? Land at Hask after.',
  aircraft: 'varn-cinderjack',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'day',
  wind: { fromDeg: 160, kt: 15 },
  plume: { stage: 'black-anvil', clockStartMin: 2 },
  fuelL: 140,
  cargo: { name: 'sample pods', kg: 90 },
  payKr: 600,
  stages: [
    { goal: 'ferry-climb', title: 'Climb over Hask Ridge', to: 'hask-ridge', minAltM: 1000 },
    { goal: 'plume-sample', title: 'Fill the sample pods', seconds: 15, minAltM: 800, maxAltM: 1200 },
    { goal: 'precision-landing', title: 'Land on Hask Strip', airfield: 'hask-strip', maxSinkFpm: 400 },
  ],
  decisions: [{ kind: 'sample-deeper-or-leave' }, { kind: 'press-or-divert', alternate: 'brine-point' }],
  debrief: {
    win: 'Pods full, windscreen sandblasted, pilot intact. The observatory is very excited about the grit.',
    lose: 'The plume kept the samples and the aircraft. The observatory will study both, eventually.',
  },
};
