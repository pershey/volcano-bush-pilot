// Radio line: the Mechanic confirms the tanks have run dry.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'mechanic-fuel-out',
  on: 'fuel-out',
  speaker: 'Mechanic',
  text: 'Engine is quiet because the tanks are empty. Best glide speed, pick a field, no turns back.',
  weight: 2,
  oncePerSortie: true,
};
