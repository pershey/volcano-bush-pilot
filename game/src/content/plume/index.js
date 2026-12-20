// Every plume stage of Mount Varn, one file each, listed by order. A sortie names a stage by id.
import firstBreath from './first-breath.js';
import greyCurtain from './grey-curtain.js';
import blackAnvil from './black-anvil.js';
import emberFall from './ember-fall.js';
import longDark from './long-dark.js';

export const PLUME_STAGES = [firstBreath, greyCurtain, blackAnvil, emberFall, longDark].sort((a, b) => a.order - b.order);

export function plumeStageById(id) {
  return PLUME_STAGES.find((stage) => stage.id === id) ?? null;
}
