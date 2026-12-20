// Medal: Limped Home. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'limped-home',
  name: 'Limped Home',
  tier: 'silver',
  description: 'Fly through at least one failure and still finish the sortie.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'failuresSurvived', min: 1 }] },
};
