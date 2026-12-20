// Radio line: the Mechanic reacts to a hard touchdown.
// on names the event that keys it; {sink} is filled with the sink rate at touchdown.
export default {
  id: 'mechanic-touchdown-hard',
  on: 'touchdown-hard',
  speaker: 'Mechanic',
  text: '{sink} on touchdown. I heard that from the hangar. Taxi slowly and do not look at me.',
  weight: 2,
  oncePerSortie: true,
};
