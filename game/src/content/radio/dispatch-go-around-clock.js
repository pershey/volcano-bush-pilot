// Radio line: Dispatch logs a go-around and reminds the pilot the ash clock keeps running.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-go-around-clock',
  on: 'go-around',
  speaker: 'Dispatch',
  text: 'Go-around logged. The ash clock does not stop for it, so keep this circuit tight.',
  weight: 2,
  oncePerSortie: false,
};
