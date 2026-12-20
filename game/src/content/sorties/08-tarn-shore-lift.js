// Sortie 8: Tarn Shore Lift. Ember-fall over the west: land the Bulkhead on the lakeside sand,
// load four patients from the camp, and fly them to the Ostrel clinic before either strip closes.
export default {
  id: 'tarn-shore-lift',
  order: 8,
  title: 'Tarn Shore Lift',
  brief: 'Embers are falling on Tarn Lake and four campers cannot walk out. Land on the sand, load them, get to Ostrel.',
  aircraft: 'hask-bulkhead',
  origin: 'sallow-field',
  start: 'airborne',
  timeOfDay: 'dusk',
  wind: { fromDeg: 260, kt: 16 },
  plume: { stage: 'ember-fall', clockStartMin: 1 },
  fuelL: 190,
  cargo: { name: 'stretchers and oxygen', kg: 180 },
  payKr: 650,
  stages: [
    {
      goal: 'ring-gates',
      title: 'Run in under the ash',
      gates: [
        { at: 'greywater-bridge', altM: 200, radiusM: 50 },
        { at: 'kelder-farms', altM: 180, radiusM: 50 },
      ],
    },
    { goal: 'medevac-pickup', title: 'Load four at Tarn Shore', airfield: 'tarn-shore', patients: 4, loadSeconds: 14 },
    { goal: 'precision-landing', title: 'Deliver to Ostrel clinic', airfield: 'ostrel-grass', maxSinkFpm: 400 },
  ],
  decisions: [{ kind: 'refuel-or-turnaround' }, { kind: 'press-or-divert', alternate: 'sallow-field' }],
  debrief: {
    win: 'Four campers, four stretchers, one clinic. The camp on Tarn Shore is finally empty.',
    lose: 'The sand strip is under ash now. Whoever goes back for them will need a better day than yours.',
  },
};
