// Radio line: Brine Point Light reports losing the aircraft and turning out a search.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'light-crash',
  on: 'crash',
  speaker: 'Brine Point Light',
  text: 'Lost you in the murk. Beacon is turning and the boat is going out. Hold on.',
  weight: 2,
  oncePerSortie: true,
};
