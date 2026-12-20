// Radio line: the Mechanic leaves a decision to the pilot.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'mechanic-decision-offered-opinion',
  on: 'decision-offered',
  speaker: 'Mechanic',
  text: 'Decision is yours. The engine and I both have opinions, but neither of us is flying.',
  weight: 2,
  oncePerSortie: false,
};
