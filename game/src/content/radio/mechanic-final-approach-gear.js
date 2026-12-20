// Radio line: the Mechanic asks for a gentle arrival as the aircraft turns final.
// on names the event that keys it; {strip} is filled with the strip being approached.
export default {
  id: 'mechanic-final-approach-gear',
  on: 'final-approach',
  speaker: 'Mechanic',
  text: 'Final for {strip}. Fly it on, do not drop it on. The gear has had a long week.',
  weight: 2,
  oncePerSortie: false,
};
