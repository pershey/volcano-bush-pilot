// Radio line: Dispatch hands over the next leg of the sortie.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-stage-start',
  on: 'stage-start',
  speaker: 'Dispatch',
  text: 'Next leg is on your map. Same as always: quick first, careful second.',
  weight: 2,
  oncePerSortie: false,
};
