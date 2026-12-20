// Refit: broad-chord elevator. A wider elevator panel and a longer horn for a stronger pull in the flare.
// modify lists the changes it makes to an aircraft's specs when fitted in its slot.
export default {
  id: 'broad-chord-elevator',
  name: 'Broad-chord elevator',
  slot: 'airframe',
  costKr: 210,
  unlockSortie: 3,
  summary: 'The nose comes up a sixth quicker for flares and pull-outs. Extra weight sits on the tail.',
  modify: { pitchRateMul: 1.15, emptyKgAdd: 10 },
};
