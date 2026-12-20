// Medal: Steady Hand. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'steady-hand',
  name: 'Steady Hand',
  tier: 'bronze',
  description: 'Finish with the throttle moved smoothly for 80% of the flight.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'throttleSmoothPct', min: 80 }] },
};
