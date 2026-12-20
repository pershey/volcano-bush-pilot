// Radio line: Dispatch passes on word of a damaged part and puts the flying first.
// on names the event that keys it; {part} is filled with the damaged part.
export default {
  id: 'dispatch-damage-taken-forms',
  on: 'damage-taken',
  speaker: 'Dispatch',
  text: 'Mechanic says your {part} is hurt. Fly the aircraft first. We do the forms later.',
  weight: 2,
  oncePerSortie: false,
};
