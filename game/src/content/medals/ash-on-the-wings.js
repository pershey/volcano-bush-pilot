// Medal: Ash on the Wings. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'ash-on-the-wings',
  name: 'Ash on the Wings',
  tier: 'bronze',
  description: 'Spend at least 30 seconds in the ash and still finish in one piece.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'ashExposureSec', min: 30 }] },
};
