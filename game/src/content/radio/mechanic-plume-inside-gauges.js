// Radio line: the Mechanic tells the pilot what to watch inside the plume.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'mechanic-plume-inside-gauges',
  on: 'plume-inside',
  speaker: 'Mechanic',
  text: 'You are in the ash. Watch oil temperature and power. If either drifts, get out.',
  weight: 2,
  oncePerSortie: true,
};
