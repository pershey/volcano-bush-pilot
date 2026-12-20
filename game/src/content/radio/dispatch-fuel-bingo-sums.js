// Radio line: Dispatch calls bingo fuel from the fuel sums.
// on names the event that keys it; {fuel} is filled with the fuel left on board.
export default {
  id: 'dispatch-fuel-bingo-sums',
  on: 'fuel-bingo',
  speaker: 'Dispatch',
  text: 'Sums say bingo, {fuel} aboard. Head for the strip while the sums still work.',
  weight: 2,
  oncePerSortie: true,
};
