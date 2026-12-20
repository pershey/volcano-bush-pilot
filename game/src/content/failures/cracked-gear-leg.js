// Failure: cracked gear leg. A firm arrival puts a crack in the main leg and twists a brake line.
// trigger says when it strikes, damage is the health the part loses, effect is what the pilot then feels.
export default {
  id: 'cracked-gear-leg',
  name: 'Cracked gear leg',
  part: 'gear',
  trigger: { kind: 'hard-landing', fpm: 700 },
  damage: 0.45,
  effect: { brakeMul: 0.5, dragAdd: 0.012 },
  annunciator: 'GEAR LEG',
  handling: 'Brakes grab weakly and the bent leg drags in the air.',
  remedy: 'Pick the longest strip you can reach and touch down slow and soft.',
};
