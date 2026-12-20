// Radio line: the Mechanic signs the aircraft off at the start of a sortie.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'mechanic-sortie-start-walkround',
  on: 'sortie-start',
  speaker: 'Mechanic',
  text: 'Walked round her twice. Oil topped, tyres honest. Bring her back in one piece.',
  weight: 2,
  oncePerSortie: true,
};
