// Failure: jammed flap track. A hard pull twists the wing and the flap carriage binds in its rail.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'jammed-flap-track',
  name: 'Jammed flap track',
  part: 'flaps',
  trigger: { kind: 'over-g', g: 3.4 },
  damage: 0.2,
  effect: { flapsJam: true, rollBias: 0.06 },
  annunciator: 'FLAPS JAM',
  handling: 'The flaps stay where they were and one side sits a little lower than the other.',
  remedy: 'Plan a flapless landing: more speed on final and a longer float before touchdown.',
};
