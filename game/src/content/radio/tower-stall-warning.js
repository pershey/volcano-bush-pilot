// Radio line: Sallow Tower sees the airspeed falling toward a stall.
// on names the event that keys it; {speed} is filled with the current airspeed.
export default {
  id: 'tower-stall-warning',
  on: 'stall-warning',
  speaker: 'Sallow Tower',
  text: 'Showing {speed} and falling. Nose down before the wing gives up on you.',
  weight: 2,
  oncePerSortie: false,
};
