// Radio line: Sallow Tower acknowledges the aircraft leaving the ground.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-takeoff',
  on: 'takeoff',
  speaker: 'Sallow Tower',
  text: 'Wheels up. Wind is as forecast, which makes it the only thing today that is.',
  weight: 2,
  oncePerSortie: true,
};
