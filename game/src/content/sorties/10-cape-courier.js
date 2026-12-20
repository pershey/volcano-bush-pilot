// Sortie 10: Cape Courier. The fast Gull runs spare valves across the dark north-east: gates past Hask,
// one crate onto the quarry road, and a landing on the shortest strip on the island.
export default {
  id: 'cape-courier',
  order: 10,
  title: 'Cape Courier',
  brief: 'Hask needs a pump valve and Brine Point needs a courier. The Gull is quick. Be quicker than the embers.',
  aircraft: 'sallow-gull',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'dusk',
  wind: { fromDeg: 20, kt: 18 },
  plume: { stage: 'ember-fall', clockStartMin: 2 },
  fuelL: 100,
  cargo: { name: 'pump valve and dispatches', kg: 70 },
  payKr: 760,
  stages: [
    {
      goal: 'ring-gates',
      title: 'Race the coast north',
      gates: [
        { at: 'port-sallow', altM: 180, radiusM: 44 },
        { at: 'greywater-bridge', altM: 240, radiusM: 44 },
        { at: 'hask-ridge', altM: 620, radiusM: 44 },
        { at: 'hask', altM: 380, radiusM: 44 },
      ],
    },
    { goal: 'airdrop', title: 'Drop the valve on Hask', zone: { at: 'hask', radiusM: 80 }, crates: 1, maxAglM: 100, maxKt: 90 },
    { goal: 'precision-landing', title: 'Land at Brine Point', airfield: 'brine-point', maxSinkFpm: 350 },
  ],
  decisions: [{ kind: 'press-or-divert', alternate: 'sallow-field' }, { kind: 'land-or-go-around' }],
  debrief: {
    win: 'Hask has water pressure, Brine Point has its post, and the Gull has a cliff at both ends of its parking spot.',
    lose: 'The valve is somewhere on the ridge. So is the Gull. Dispatch is updating the map.',
  },
};
