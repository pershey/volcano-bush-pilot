// Medal: Fumes and Faith. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'fumes-and-faith',
  name: 'Fumes and Faith',
  tier: 'silver',
  description: 'Land on the reserve tank and still finish the job in one piece.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'landedOnReserve', is: true }] },
};
