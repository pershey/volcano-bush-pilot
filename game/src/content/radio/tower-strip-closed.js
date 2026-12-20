// Radio line: Sallow Tower reports that the ash has closed a strip.
// on names the event that keys it; {strip} is filled with the strip that just closed.
export default {
  id: 'tower-strip-closed',
  on: 'strip-closed',
  speaker: 'Sallow Tower',
  text: '{strip} is closed. Ash on the runway, nobody home. Find somewhere else to put down.',
  weight: 2,
  oncePerSortie: false,
};
