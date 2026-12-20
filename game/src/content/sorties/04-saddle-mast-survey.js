// Sortie 4: Saddle Mast Survey. Climb the Sprite over the saddle, circle the relay mast so the
// mechanics can see the ash on its insulators, then drop onto the short shelf at Hask Strip.
export default {
  id: 'saddle-mast-survey',
  order: 4,
  title: 'Saddle Mast Survey',
  brief: 'Radio keeps dropping out. Climb to the Saddle relay mast, circle it for the mechanics, then land on Hask Strip.',
  aircraft: 'kessa-sprite',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'day',
  wind: { fromDeg: 120, kt: 12 },
  plume: { stage: 'grey-curtain', clockStartMin: 1 },
  fuelL: 90,
  cargo: { name: 'long-lens camera', kg: 25 },
  payKr: 420,
  stages: [
    { goal: 'ferry-climb', title: 'Climb over the saddle', to: 'saddle-relay-mast', minAltM: 900 },
    { goal: 'survey-orbit', title: 'Circle the relay mast', around: 'saddle-relay-mast', radiusM: 700, toleranceM: 200, altM: 950, seconds: 40 },
    { goal: 'precision-landing', title: 'Land on Hask Strip', airfield: 'hask-strip', maxSinkFpm: 450 },
  ],
  decisions: [{ kind: 'press-or-divert', alternate: 'brine-point' }],
  debrief: {
    win: 'The mechanics counted every fouled insulator from your photos. Radio should hold another day.',
    lose: 'Radio is still dropping out, and now Dispatch cannot even ask where you went.',
  },
};
