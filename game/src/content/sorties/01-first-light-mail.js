// Sortie 1: First Light Mail. A gentle first morning: thread the valley gates, drop the mail at Ostrel,
// and bring the Packmule home before the first ash reaches Cinder Flats.
// stages run in order, each naming one goal kind from content/goals; decisions name kinds from content/decisions.
export default {
  id: 'first-light-mail',
  order: 1,
  title: 'First Light Mail',
  brief: 'Mount Varn woke in the night. Fly the morning mail down the Greywater, drop it on Ostrel, and come home.',
  aircraft: 'tolvar-packmule',
  origin: 'sallow-field',
  start: 'runway',
  timeOfDay: 'dawn',
  wind: { fromDeg: 285, kt: 6 },
  plume: { stage: 'first-breath', clockStartMin: 0 },
  fuelL: 110,
  cargo: { name: 'mail sacks', kg: 120 },
  payKr: 300,
  stages: [
    {
      goal: 'ring-gates',
      title: 'Thread the Greywater gates',
      gates: [
        { at: 'greywater-bridge', altM: 190, radiusM: 46 },
        { at: 'greywater-gorge', altM: 300, radiusM: 46 },
        { at: 'kelder-farms', altM: 230, radiusM: 46 },
      ],
    },
    { goal: 'airdrop', title: 'Drop the mail on Ostrel', zone: { at: 'ostrel', radiusM: 110 }, crates: 2, maxAglM: 130, maxKt: 95 },
    { goal: 'precision-landing', title: 'Land back at Sallow Field', airfield: 'sallow-field', maxSinkFpm: 480 },
  ],
  decisions: [{ kind: 'land-or-go-around' }],
  debrief: {
    win: 'Mail delivered and the Packmule is back on the line. Dispatch already has the next load.',
    lose: 'Ostrel waits another day for its mail. Walk the wreck, then walk to the hangar.',
  },
};
