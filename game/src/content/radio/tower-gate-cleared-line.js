// Radio line: Sallow Tower confirms a gate flown on the line.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-gate-cleared-line',
  on: 'gate-cleared',
  speaker: 'Sallow Tower',
  text: 'Through the gate, right on the line. Whoever set these out will be pleased.',
  weight: 2,
  oncePerSortie: false,
};
