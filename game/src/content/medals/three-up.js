// Medal: Three Up. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'three-up',
  name: 'Three Up',
  tier: 'silver',
  description: 'From sortie 4 on, reach x3 with no stalls, and finish.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 4 },
      { stat: 'peakMultiplier', min: 3 },
      { stat: 'stalls', max: 0 },
    ],
  },
};
