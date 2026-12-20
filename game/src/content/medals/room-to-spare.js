// Medal: Room to Spare. Awarded at the debrief when every test passes against the sortie's flight record.
// A test names one stat of the record with min, max or is.
export default {
  id: 'room-to-spare',
  name: 'Room to Spare',
  tier: 'gold',
  description: 'Fly the last four out of Hask with a minute on the ash clock and no go-around.',
  test: {
    all: [
      { stat: 'completed', is: true },
      { stat: 'sortieOrder', min: 9 },
      { stat: 'sortieOrder', max: 9 },
      { stat: 'patientsDelivered', min: 4 },
      { stat: 'marginToClosureSec', min: 60 },
      { stat: 'goArounds', max: 0 },
    ],
  },
};
