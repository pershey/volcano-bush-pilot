// Medal: Brisk Courier. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'brisk-courier',
  name: 'Brisk Courier',
  tier: 'silver',
  description: 'Reach 170 knots without a second past the redline, and finish.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'maxKt', min: 170 }, { stat: 'overspeedSec', max: 0 }] },
};
