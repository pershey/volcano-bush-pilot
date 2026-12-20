// Radio line: the Mechanic objects to the aircraft going past its never-exceed speed.
// on names the event that keys it; {speed} is filled with the current airspeed.
export default {
  id: 'mechanic-overspeed',
  on: 'overspeed',
  speaker: 'Mechanic',
  text: '{speed} is more than the airframe signed up for. Ease off before the rivets start leaving.',
  weight: 2,
  oncePerSortie: false,
};
