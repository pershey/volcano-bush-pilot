// Radio line: Varn Observatory gives the plume outlook at the start of a sortie.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'observatory-sortie-start',
  on: 'sortie-start',
  speaker: 'Varn Observatory',
  text: 'Varn is still talking. Plume is drifting east-south-east. Plan your way home around it.',
  weight: 2,
  oncePerSortie: true,
};
