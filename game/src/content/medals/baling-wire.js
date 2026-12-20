// Medal: Baling Wire. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'baling-wire',
  name: 'Baling Wire',
  tier: 'silver',
  description: 'Finish with two or more parts hurt and a quarter of the airframe gone.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'crashed', is: false },
      { stat: 'partsDamaged', min: 2 },
      { stat: 'damageTakenPct', min: 25 },
    ],
  },
};
