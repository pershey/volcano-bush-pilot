// Medal: Last Light, Best Light. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'last-light-best-light',
  name: 'Last Light, Best Light',
  tier: 'gold',
  description: 'Close the last sortie into Sallow with a top-grade landing and no stalls.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 12 },
      { stat: 'landingGradePoints', min: 4 },
      { stat: 'stalls', max: 0 },
    ],
  },
};
