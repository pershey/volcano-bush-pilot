// Medal: Greased It. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'greased-it',
  name: 'Greased It',
  tier: 'bronze',
  description: 'Finish the sortie with a landing graded 3 or better.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'landingGradePoints', min: 3 }] },
};
