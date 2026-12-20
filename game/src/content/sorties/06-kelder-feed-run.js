// Sortie 6: Kelder Feed Run. The Bulkhead's first real load: drag four pallets of feed up the
// Greywater gates, drop them on Kelder Farms, and put the heavy freighter down at Ostrel.
export default {
  id: 'kelder-feed-run',
  order: 6,
  title: 'Kelder Feed Run',
  brief: 'Ash on the pasture means no grazing at Kelder. Four pallets of feed, one heavy freighter, and a road that is gone.',
  aircraft: 'hask-bulkhead',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'dusk',
  wind: { fromDeg: 300, kt: 14 },
  plume: { stage: 'black-anvil', clockStartMin: 1 },
  fuelL: 230,
  cargo: { name: 'feed pallets', kg: 950 },
  payKr: 520,
  stages: [
    {
      goal: 'ring-gates',
      title: 'Haul up the Greywater',
      gates: [
        { at: 'greywater-bridge', altM: 220, radiusM: 55 },
        { at: 'greywater-gorge', altM: 340, radiusM: 55 },
        { at: 'ostrel', altM: 260, radiusM: 55 },
      ],
    },
    { goal: 'airdrop', title: 'Drop feed on Kelder Farms', zone: { at: 'kelder-farms', radiusM: 130 }, crates: 4, maxAglM: 150, maxKt: 105 },
    { goal: 'precision-landing', title: 'Land the Bulkhead at Ostrel', airfield: 'ostrel-grass', maxSinkFpm: 420 },
  ],
  decisions: [{ kind: 'jettison-or-carry' }, { kind: 'land-or-go-around' }],
  debrief: {
    win: 'Four pallets in the barley, none on a roof. The cows have opinions, but they are eating.',
    lose: 'There is feed scattered across half of Kelder and a freighter in the hedge. Mixed results.',
  },
};
