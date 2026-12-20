// Medal: Ball in the Middle. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'ball-in-the-middle',
  name: 'Ball in the Middle',
  tier: 'bronze',
  description: 'Finish with your turns coordinated for 80% of the flight.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'coordinatedPct', min: 80 }] },
};
