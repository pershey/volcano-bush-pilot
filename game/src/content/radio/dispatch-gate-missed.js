// Radio line: Dispatch notes a missed gate.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-gate-missed',
  on: 'gate-missed',
  speaker: 'Dispatch',
  text: 'Missed that gate. Swing back for it if the clock allows. It usually does not.',
  weight: 2,
  oncePerSortie: false,
};
