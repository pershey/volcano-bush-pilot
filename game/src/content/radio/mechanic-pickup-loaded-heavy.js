// Radio line: the Mechanic warns that the aircraft is heavier with the patients aboard.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'mechanic-pickup-loaded-heavy',
  on: 'pickup-loaded',
  speaker: 'Mechanic',
  text: 'Patients aboard, so she is heavier. Longer roll, flatter climb. Do not be clever.',
  weight: 2,
  oncePerSortie: true,
};
