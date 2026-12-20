// Radio line: Varn Observatory reports ashfall past the limit over a strip.
// on names the event that keys it; {strip} is filled with the strip that just closed.
export default {
  id: 'observatory-strip-closed-ashfall',
  on: 'strip-closed',
  speaker: 'Varn Observatory',
  text: 'Ashfall over {strip} is past the limit. Strike it off your chart for today.',
  weight: 2,
  oncePerSortie: false,
};
