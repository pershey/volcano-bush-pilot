// Medal: Second Look. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'second-look',
  name: 'Second Look',
  tier: 'bronze',
  description: 'Go around at least once, then land and finish the sortie.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'goArounds', min: 1 }] },
};
