// Radio line: Dispatch logs a gate flown cleanly.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-gate-cleared',
  on: 'gate-cleared',
  speaker: 'Dispatch',
  text: 'Gate logged. Keep that line and nobody has to fill in a form.',
  weight: 2,
  oncePerSortie: false,
};
