// Medal: Clean Cowl. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'clean-cowl',
  name: 'Clean Cowl',
  tier: 'bronze',
  description: 'Finish having spent no more than 5 seconds in the ash.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'ashExposureSec', max: 5 }] },
};
