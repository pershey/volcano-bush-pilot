// Radio line: the Mechanic comments on a firm touchdown.
// on names the event that keys it; {sink} is filled with the sink rate at touchdown.
export default {
  id: 'mechanic-touchdown-firm',
  on: 'touchdown-firm',
  speaker: 'Mechanic',
  text: 'Firm one, {sink}. The gear will forgive you this time. It keeps count, though.',
  weight: 2,
  oncePerSortie: true,
};
