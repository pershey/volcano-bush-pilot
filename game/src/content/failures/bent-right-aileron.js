// Failure: bent right aileron. A rut or a stone on an unpaved strip catches the right wingtip.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'bent-right-aileron',
  name: 'Bent right aileron',
  part: 'right-wing',
  trigger: { kind: 'rough-field', kt: 50 },
  damage: 0.25,
  effect: { rollAuthMul: 0.7, rollBias: 0.1 },
  annunciator: 'R AILERON',
  handling: 'Rolls slowly and drifts right whenever you let go of the stick.',
  remedy: 'Trim it out with a steady touch of left stick and start every turn early.',
};
