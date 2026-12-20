// Radio line: Ostrel Clinic signals that the patients are aboard and the doors are shut.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'clinic-pickup-loaded',
  on: 'pickup-loaded',
  speaker: 'Ostrel Clinic',
  text: 'Patients strapped in, doors shut. Fly like you are carrying eggs, because you are.',
  weight: 2,
  oncePerSortie: true,
};
