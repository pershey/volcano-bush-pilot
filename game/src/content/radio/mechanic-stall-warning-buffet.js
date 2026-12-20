// Radio line: the Mechanic reads the buffet before a stall.
// on names the event that keys it; {speed} is filled with the current airspeed.
export default {
  id: 'mechanic-stall-warning-buffet',
  on: 'stall-warning',
  speaker: 'Mechanic',
  text: '{speed} and the wing is shaking. That is it asking, politely, for more speed.',
  weight: 2,
  oncePerSortie: false,
};
