// Radio line: Sallow Tower acknowledges an engine stopped for want of fuel.
// on names the event that keys it; this line needs no placeholders.
export default {
  id: 'tower-fuel-out-glide',
  on: 'fuel-out',
  speaker: 'Sallow Tower',
  text: 'Copy dead engine. Every open strip is yours. Pick the nearest and hold your speed.',
  weight: 2,
  oncePerSortie: true,
};
