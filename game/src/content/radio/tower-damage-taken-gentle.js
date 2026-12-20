// Radio line: Sallow Tower acknowledges a damaged part and asks for gentle flying.
// on names the event that keys it; {part} is filled with the damaged part.
export default {
  id: 'tower-damage-taken-gentle',
  on: 'damage-taken',
  speaker: 'Sallow Tower',
  text: 'Copy trouble with your {part}. Smaller inputs, wider turns, no surprises from here.',
  weight: 2,
  oncePerSortie: false,
};
