// Medal: Feather Touch. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'feather-touch',
  name: 'Feather Touch',
  tier: 'silver',
  description: 'Touch down at under 120 feet per minute, on the centre line.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'touchdownFpm', max: 120 }, { stat: 'centrelineM', max: 4 }] },
};
