// Medal: Slow Over the Fence. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'slow-over-the-fence',
  name: 'Slow Over the Fence',
  tier: 'bronze',
  description: 'Touch down at 55 knots or less and stay down without a bounce.',
  test: { all: [{ stat: 'completed', is: true }, { stat: 'touchdownKt', max: 55 }, { stat: 'bounces', max: 0 }] },
};
