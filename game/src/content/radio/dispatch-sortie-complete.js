// Radio line: Dispatch closes out a finished sortie.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-sortie-complete',
  on: 'sortie-complete',
  speaker: 'Dispatch',
  text: 'Logged and paid. Get a coffee while it is still warm. The mountain is not done.',
  weight: 2,
  oncePerSortie: true,
};
