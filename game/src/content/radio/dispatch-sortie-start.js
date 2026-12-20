// Radio line: Dispatch sends you off at the start of a sortie.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-sortie-start',
  on: 'sortie-start',
  speaker: 'Dispatch',
  text: 'Paperwork signed, fuel in the tanks. Get it there before the mountain does.',
  weight: 2,
  oncePerSortie: true,
};
