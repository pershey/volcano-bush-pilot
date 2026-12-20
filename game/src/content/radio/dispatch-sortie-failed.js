// Radio line: Dispatch scrubs a sortie that did not get done.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-sortie-failed',
  on: 'sortie-failed',
  speaker: 'Dispatch',
  text: 'Sortie scrubbed. The job is still on the board. Try again when you are ready.',
  weight: 2,
  oncePerSortie: true,
};
