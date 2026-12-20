// Medal: Last One Out. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'last-one-out',
  name: 'Last One Out',
  tier: 'gold',
  description: 'Touch down with 10 seconds or less left before the ash closes the strip.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'marginToClosureSec', max: 10 }] },
};
