// Radio line: Varn Observatory times the ash front reaching the strip you are flying to.
// on names the event that keys it; {strip} and {clock} are filled from the sortie as it stands.
export default {
  id: 'observatory-strip-closing-soon-front',
  on: 'strip-closing-soon',
  speaker: 'Varn Observatory',
  text: 'Ash front reaches {strip} in about {clock}. We measure it. We do not argue with it.',
  weight: 2,
  oncePerSortie: true,
};
