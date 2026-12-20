// Medal: Long Way Round. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'long-way-round',
  name: 'Long Way Round',
  tier: 'bronze',
  description: 'Divert to an alternate strip, make at least two calls, and finish.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'diverted', is: true }, { stat: 'decisionsTaken', min: 2 }] },
};
