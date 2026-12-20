// Radio line: Varn Observatory warns that the aircraft has reached the edge of the plume.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'observatory-plume-edge',
  on: 'plume-edge',
  speaker: 'Varn Observatory',
  text: 'You are at the plume edge. Ash eats engines slowly, then all at once. Do not linger.',
  weight: 2,
  oncePerSortie: true,
};
