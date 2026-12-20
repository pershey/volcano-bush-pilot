// Radio line: the Mechanic calls bingo fuel.
// on names the event that keys it; {fuel} is filled with the fuel left on board.
export default {
  id: 'mechanic-fuel-bingo',
  on: 'fuel-bingo',
  speaker: 'Mechanic',
  text: 'That is bingo, {fuel} left. Turn for a strip now, or explain it to me later.',
  weight: 2,
  oncePerSortie: true,
};
