// Medal: Quiet Engine. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'quiet-engine',
  name: 'Quiet Engine',
  tier: 'gold',
  description: 'Glide the anvil run home dead-stick with a landing graded 3 and no bounce.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 11 },
      { stat: 'sortieOrder', max: 11 },
      { stat: 'landingGradePoints', min: 3 },
      { stat: 'bounces', max: 0 },
    ],
  },
};
