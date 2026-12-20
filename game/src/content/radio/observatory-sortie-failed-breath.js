// Radio line: Varn Observatory consoles the pilot after a sortie that did not get done.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'observatory-sortie-failed-breath',
  on: 'sortie-failed',
  speaker: 'Varn Observatory',
  text: 'The mountain won that one. It will still be erupting next time. Take a breath first.',
  weight: 2,
  oncePerSortie: true,
};
