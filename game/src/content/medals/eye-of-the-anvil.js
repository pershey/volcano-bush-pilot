// Medal: Eye of the Anvil. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'eye-of-the-anvil',
  name: 'Eye of the Anvil',
  tier: 'gold',
  description: 'From sortie 11 on, spend 20 seconds in the ash and come out under 5% damaged.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'crashed', is: false },
      { stat: 'sortieOrder', min: 11 },
      { stat: 'ashExposureSec', min: 20 },
      { stat: 'damageTakenPct', max: 5 },
    ],
  },
};
