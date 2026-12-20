// Radio line: Sallow Tower notes a gate flown around instead of through.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-gate-missed-round',
  on: 'gate-missed',
  speaker: 'Sallow Tower',
  text: 'You went round that gate, not through it. Still counts as missed.',
  weight: 2,
  oncePerSortie: false,
};
