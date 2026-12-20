// Medal: Easy on the Rivets. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'easy-on-the-rivets',
  name: 'Easy on the Rivets',
  tier: 'bronze',
  description: 'Finish without ever loading the airframe past 2 g.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'crashed', is: false }, { stat: 'maxG', max: 2 }] },
};
