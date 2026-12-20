// Medal: Long Groove. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'long-groove',
  name: 'Long Groove',
  tier: 'gold',
  description: 'Hold a 90 s smooth-throttle streak and a 60 s clean-turn streak, and reach x4.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'bestThrottleStreakSec', min: 90 },
      { stat: 'bestTurnStreakSec', min: 60 },
      { stat: 'coordinatedPct', min: 85 },
      { stat: 'peakMultiplier', min: 4 },
    ],
  },
};
