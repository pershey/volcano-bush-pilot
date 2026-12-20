// Radio line: Sallow Tower compliments a soft touchdown.
// on names the event that keys it; {sink} is filled with the sink rate at touchdown.
export default {
  id: 'tower-touchdown-smooth',
  on: 'touchdown-smooth',
  speaker: 'Sallow Tower',
  text: 'Lovely. {sink} at touchdown. Nobody in the back spilled their tea.',
  weight: 2,
  oncePerSortie: true,
};
