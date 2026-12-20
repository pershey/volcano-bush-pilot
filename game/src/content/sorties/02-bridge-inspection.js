// Sortie 2: Bridge Inspection. Still a quiet sky: skim the Greywater Bridge for flood damage,
// orbit the gorge for the roads office, and set the Packmule down on Ostrel's soft grass.
export default {
  id: 'bridge-inspection',
  order: 2,
  title: 'Bridge Inspection',
  brief: 'The roads office wants eyes on the Greywater Bridge before the ash floods come. Look low, look slow, then land at Ostrel.',
  aircraft: 'tolvar-packmule',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'day',
  wind: { fromDeg: 300, kt: 8 },
  plume: { stage: 'first-breath', clockStartMin: 0 },
  fuelL: 105,
  cargo: { name: 'survey camera', kg: 60 },
  payKr: 340,
  stages: [
    { goal: 'low-pass', title: 'Skim the Greywater Bridge', over: 'greywater-bridge', maxAglM: 50, lengthM: 600 },
    { goal: 'survey-orbit', title: 'Orbit the gorge for photos', around: 'greywater-gorge', radiusM: 650, toleranceM: 230, altM: 420, seconds: 30 },
    { goal: 'precision-landing', title: 'Land on Ostrel Grass', airfield: 'ostrel-grass', maxSinkFpm: 500 },
  ],
  decisions: [{ kind: 'land-or-go-around' }],
  debrief: {
    win: 'Arches are sound, photos are sharp. The roads office says thank you, which is rare.',
    lose: 'The bridge is fine. The aircraft is not. The roads office will want a report on that too.',
  },
};
