// Medal: Valve on the Porch. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'valve-on-the-porch',
  name: 'Valve on the Porch',
  tier: 'silver',
  description: 'On the cape courier run, put the valve inside the Hask drop zone and finish.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 10 },
      { stat: 'sortieOrder', max: 10 },
      { stat: 'cratesOnTarget', min: 1 },
    ],
  },
};
