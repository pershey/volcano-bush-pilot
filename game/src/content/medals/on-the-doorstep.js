// Medal: On the Doorstep. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'on-the-doorstep',
  name: 'On the Doorstep',
  tier: 'silver',
  description: 'Put three crates inside the drop zone and finish the sortie.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'cratesOnTarget', min: 3 }] },
};
