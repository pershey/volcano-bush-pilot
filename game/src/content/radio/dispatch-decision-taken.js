// Radio line: Dispatch acknowledges the pilot's decision.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'dispatch-decision-taken',
  on: 'decision-taken',
  speaker: 'Dispatch',
  text: 'Copy. Plan amended. Nobody here is going to argue with the person flying.',
  weight: 2,
  oncePerSortie: false,
};
