// Radio line: the Mechanic reacts to a part of the aircraft being damaged.
// on names the event that keys it; {part} is filled with the damaged part.
export default {
  id: 'mechanic-damage-taken',
  on: 'damage-taken',
  speaker: 'Mechanic',
  text: 'Your {part} just took a hit. It will hold if you are gentle with it. I mean gentle.',
  weight: 2,
  oncePerSortie: false,
};
