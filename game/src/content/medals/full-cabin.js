// Medal: Full Cabin. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'full-cabin',
  name: 'Full Cabin',
  tier: 'gold',
  description: 'Deliver four patients with the aircraft under 10% damaged and no hard pulls.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'patientsDelivered', min: 4 },
      { stat: 'damageTakenPct', max: 10 },
      { stat: 'maxG', max: 2.5 },
    ],
  },
};
