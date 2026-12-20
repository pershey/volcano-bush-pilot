// Medal: Not a Scratch. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'not-a-scratch',
  name: 'Not a Scratch',
  tier: 'gold',
  description: 'From sortie 8 on, finish with no damage, no stalls and no overspeed.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 8 },
      { stat: 'damageTakenPct', max: 0 },
      { stat: 'stalls', max: 0 },
      { stat: 'overspeedSec', max: 0 },
    ],
  },
};
