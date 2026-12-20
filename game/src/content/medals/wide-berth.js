// Medal: Wide Berth. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'wide-berth',
  name: 'Wide Berth',
  tier: 'bronze',
  description: 'Touch down with two minutes or more left before the ash closes the strip.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'marginToClosureSec', min: 120 }] },
};
