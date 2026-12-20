// Medal: Thread the Needle. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'thread-the-needle',
  name: 'Thread the Needle',
  tier: 'silver',
  description: 'Clear four or more gates in one sortie and miss none.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'gatesCleared', min: 4 }, { stat: 'gatesMissed', max: 0 }] },
};
