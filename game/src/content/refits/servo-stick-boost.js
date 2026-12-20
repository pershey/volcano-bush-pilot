// Refit: servo stick boost. Electric servos on the control runs that take the weight out of the stick.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'servo-stick-boost',
  name: 'Servo stick boost',
  slot: 'avionics',
  costKr: 330,
  unlockSortie: 6,
  summary: 'Quicker in roll and pitch on a light stick. The generator drags on the engine to run it.',
  modify: { rollRateMul: 1.08, pitchRateMul: 1.08, powerMul: 0.98 },
};
