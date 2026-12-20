// Radio line: Dispatch takes a closed strip off the board.
// on names the event that keys it; {strip} is filled with the strip that just closed.
export default {
  id: 'dispatch-strip-closed-board',
  on: 'strip-closed',
  speaker: 'Dispatch',
  text: 'Taking {strip} off the board. One fewer place to land. Plan accordingly.',
  weight: 2,
  oncePerSortie: false,
};
