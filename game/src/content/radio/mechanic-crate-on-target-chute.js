// Radio line: the Mechanic claims credit for a crate that landed in the drop zone.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'mechanic-crate-on-target-chute',
  on: 'crate-on-target',
  speaker: 'Mechanic',
  text: 'Chute opened, crate landed square. I packed that one, so I am taking the credit.',
  weight: 2,
  oncePerSortie: false,
};
