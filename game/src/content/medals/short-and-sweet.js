// Medal: Short and Sweet. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'short-and-sweet',
  name: 'Short and Sweet',
  tier: 'silver',
  description: 'Stop within 220 metres of touchdown without a single bounce.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'rolloutM', max: 220 }, { stat: 'bounces', max: 0 }] },
};
