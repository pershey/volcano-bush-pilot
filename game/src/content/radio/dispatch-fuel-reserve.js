// Radio line: Dispatch notes that the aircraft is running on its reserve.
// on names the event that keys it; {fuel} is filled with the fuel left on board.
export default {
  id: 'dispatch-fuel-reserve',
  on: 'fuel-reserve',
  speaker: 'Dispatch',
  text: 'You are on reserve, {fuel} in the tank. Land at the first open strip you can reach.',
  weight: 2,
  oncePerSortie: true,
};
