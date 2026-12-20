// Medal: Held the Course. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'held-the-course',
  name: 'Held the Course',
  tier: 'silver',
  description: 'Make two calls, never divert, never go around, and finish.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'decisionsTaken', min: 2 },
      { stat: 'diverted', is: false },
      { stat: 'goArounds', max: 0 },
    ],
  },
};
