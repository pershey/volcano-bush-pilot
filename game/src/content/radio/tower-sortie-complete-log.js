// Radio line: Sallow Tower closes out a finished sortie.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-sortie-complete-log',
  on: 'sortie-complete',
  speaker: 'Sallow Tower',
  text: 'Job done. Shut down when you are ready and sign the log on the way in.',
  weight: 2,
  oncePerSortie: true,
};
