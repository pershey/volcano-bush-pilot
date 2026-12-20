// Radio line: Brine Point Light hears that the aircraft is off the ground.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'light-takeoff-lamp',
  on: 'takeoff',
  speaker: 'Brine Point Light',
  text: 'Heard you are off the ground. Lamp stays lit until you are back on it.',
  weight: 2,
  oncePerSortie: false,
};
