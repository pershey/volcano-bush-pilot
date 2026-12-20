// Medal: Tight Fist. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'tight-fist',
  name: 'Tight Fist',
  tier: 'gold',
  description: 'From sortie 6 on, finish on under 60 litres without touching the reserve.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 6 },
      { stat: 'fuelUsedL', max: 60 },
      { stat: 'landedOnReserve', is: false },
    ],
  },
};
