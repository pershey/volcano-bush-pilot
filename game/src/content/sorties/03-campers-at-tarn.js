// Sortie 3: Campers at Tarn. The first grey curtain rolls west: thread the farm gates to Tarn Lake,
// lift a hurt camper off the sand strip, and bring them to the Ostrel clinic.
export default {
  id: 'campers-at-tarn',
  order: 3,
  title: 'Campers at Tarn',
  brief: 'A camper at Tarn Lake broke an ankle running from the ash. The Sprite is light enough for the sand. Go get them.',
  aircraft: 'kessa-sprite',
  origin: 'ostrel-grass',
  start: 'runway',
  timeOfDay: 'day',
  wind: { fromDeg: 250, kt: 10 },
  plume: { stage: 'grey-curtain', clockStartMin: 0 },
  fuelL: 95,
  cargo: { name: 'stretcher and splints', kg: 40 },
  payKr: 380,
  stages: [
    {
      goal: 'ring-gates',
      title: 'Follow the farm track west',
      gates: [
        { at: 'kelder-farms', altM: 200, radiusM: 50 },
        { at: 'tarn-lake', altM: 260, radiusM: 50 },
      ],
    },
    { goal: 'medevac-pickup', title: 'Pick up at Tarn Shore', airfield: 'tarn-shore', patients: 1, loadSeconds: 10 },
    { goal: 'precision-landing', title: 'Deliver to Ostrel clinic', airfield: 'ostrel-grass', maxSinkFpm: 480 },
  ],
  decisions: [{ kind: 'refuel-or-turnaround' }, { kind: 'land-or-go-around' }],
  debrief: {
    win: 'One ankle, set and splinted. The clinic tent hands you a cold tea and the next job.',
    lose: 'The camper walks out on their own in the end. They are not going to recommend us.',
  },
};
