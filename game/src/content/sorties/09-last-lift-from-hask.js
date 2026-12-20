// Sortie 9: Last Lift from Hask. The Black Anvil stands over the ridge and the hamlet's last four families are at the
// gravel strip. Climb the Bulkhead over Hask Ridge, load them, run the Greywater under the ash shelf and
// put a heavy, tired freighter on Sallow 30 with the reserve already showing.
export default {
  id: 'last-lift-from-hask',
  order: 9,
  title: 'Last Lift from Hask',
  brief: 'Hask is emptying tonight and you are the last seat out. Four families, one gravel strip, and a long way home on what is left in the tanks.',
  aircraft: 'hask-bulkhead',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'day',
  wind: { fromDeg: 150, kt: 12 },
  plume: { stage: 'black-anvil', clockStartMin: 1 },
  fuelL: 52,
  cargo: { name: 'blankets and a hand pump', kg: 90 },
  payKr: 720,
  stages: [
    { goal: 'ferry-climb', title: 'Climb over Hask Ridge', to: 'hask-ridge', minAltM: 700 },
    { goal: 'medevac-pickup', title: 'Load the last four at Hask', airfield: 'hask-strip', patients: 4, loadSeconds: 12 },
    {
      goal: 'ring-gates',
      title: 'Run the Greywater under the ash',
      gates: [
        { at: 'greywater-gorge', altM: 280, radiusM: 52 },
        { at: 'greywater-bridge', altM: 210, radiusM: 52 },
      ],
    },
    { goal: 'precision-landing', title: 'Land heavy on Sallow 30', airfield: 'sallow-field', maxSinkFpm: 380 },
  ],
  decisions: [{ kind: 'press-or-divert', alternate: 'brine-point' }, { kind: 'land-or-go-around' }],
  debrief: {
    win: 'Sixteen people walk off the ramp at Sallow. Behind you, Hask is a line of lamps going out one by one.',
    lose: 'The last lift did not come home. Hask waits on the ridge for an aircraft that is not flying tonight.',
  },
};
