// Radio line: Sallow Tower clears the aircraft on final.
// on names the event that keys it; {strip} is filled with the strip being approached.
export default {
  id: 'tower-final-approach',
  on: 'final-approach',
  speaker: 'Sallow Tower',
  text: 'On final for {strip}. Nobody else is mad enough to be up. Cleared to land.',
  weight: 2,
  oncePerSortie: false,
};
