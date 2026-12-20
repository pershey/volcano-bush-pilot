// Sortie 12: Last Light at Sallow. The finale: the long dark covers Kalderra. Fetch the lighthouse keepers
// off Brine Point, thread home by the lamps, and land on the last open runway on the island.
export default {
  id: 'last-light-at-sallow',
  order: 12,
  title: 'Last Light at Sallow',
  brief: 'Every strip but Sallow is gone. The Brine Point keepers kept the lamp lit for us. Bring them home. Last flight.',
  aircraft: 'orrin-longhaul',
  origin: 'sallow-field',
  start: 'airborne',
  timeOfDay: 'dusk',
  wind: { fromDeg: 30, kt: 22 },
  plume: { stage: 'long-dark', clockStartMin: 3 },
  fuelL: 120,
  cargo: { name: 'blankets and hand lamps', kg: 40 },
  payKr: 1000,
  stages: [
    { goal: 'medevac-pickup', title: 'Collect the keepers', airfield: 'brine-point', patients: 3, loadSeconds: 12 },
    {
      goal: 'ring-gates',
      title: 'Follow the lamps home',
      gates: [
        { at: 'brine-point-light', altM: 200, radiusM: 42 },
        { at: 'hask', altM: 320, radiusM: 42 },
        { at: 'greywater-bridge', altM: 220, radiusM: 42 },
        { at: 'port-sallow', altM: 150, radiusM: 42 },
      ],
    },
    { goal: 'precision-landing', title: 'Land on Sallow 30', airfield: 'sallow-field', maxSinkFpm: 300 },
  ],
  decisions: [{ kind: 'refuel-or-turnaround' }, { kind: 'land-or-go-around' }],
  debrief: {
    win: 'Wheels down on the last lit runway. The keepers are home, the lamp is out, and the Airlift can rest.',
    lose: 'The cape went dark with the keepers still on it. Sallow Tower keeps the lights on a while longer.',
  },
};
