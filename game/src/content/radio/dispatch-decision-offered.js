// Radio line: Dispatch puts a decision to the pilot.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-decision-offered',
  on: 'decision-offered',
  speaker: 'Dispatch',
  text: 'Your call, captain. Both options are bad in different ways. Pick one.',
  weight: 2,
  oncePerSortie: false,
};
