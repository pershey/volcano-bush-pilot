// Radio line: the Mechanic notes that the aircraft is down to its reserve.
// on names the event that keys it; {fuel} is filled with the fuel left on board.
export default {
  id: 'mechanic-fuel-reserve-gentle',
  on: 'fuel-reserve',
  speaker: 'Mechanic',
  text: 'Down to {fuel}, and that is the reserve. Fly straight, fly gentle, land soon.',
  weight: 2,
  oncePerSortie: true,
};
