// Radio line: Sallow Tower holds the aircraft after a hard touchdown.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-touchdown-hard-hold',
  on: 'touchdown-hard',
  speaker: 'Sallow Tower',
  text: 'We heard that one in the tower. Stop where you are. The mechanic is on the way.',
  weight: 2,
  oncePerSortie: true,
};
