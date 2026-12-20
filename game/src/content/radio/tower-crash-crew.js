// Radio line: Sallow Tower loses the aircraft and sends the crash crew.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-crash-crew',
  on: 'crash',
  speaker: 'Sallow Tower',
  text: 'Lost your return. Crash crew is rolling and the boat is alerted. We are coming to you.',
  weight: 2,
  oncePerSortie: true,
};
