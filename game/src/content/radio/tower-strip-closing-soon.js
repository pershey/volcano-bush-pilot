// Radio line: Sallow Tower warns that the ash is about to close the strip you are flying to.
// on names the event that keys it; {strip} and {clock} are filled from the sortie as it stands.
export default {
  id: 'tower-strip-closing-soon',
  on: 'strip-closing-soon',
  speaker: 'Sallow Tower',
  text: '{strip} goes under the ash in {clock}. If you are coming, come now.',
  weight: 2,
  oncePerSortie: true,
};
