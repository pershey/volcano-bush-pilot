// Everything there is to play, gathered from the one-file-per-item content folders. The numbers the
// game prints about itself (12 sorties, 9 goal kinds and so on) are the lengths of these lists, and a
// self-check at start-up makes sure every id a sortie names really exists, so a typo in one content
// file is reported instead of becoming a broken stage in the air.
import { SORTIES } from '../content/sorties/index.js';
import { GOALS, goalByKind } from '../content/goals/index.js';
import { DECISIONS, decisionByKind } from '../content/decisions/index.js';
import { AIRCRAFT } from '../content/aircraft/index.js';
import { REFITS } from '../content/refits/index.js';
import { FAILURES } from '../content/failures/index.js';
import { AIRFIELDS } from '../content/airfields/index.js';
import { PLACES } from '../content/places/index.js';
import { PLUME_STAGES } from '../content/plume/index.js';
import { MEDALS } from '../content/medals/index.js';
import { RADIO_LINES } from '../content/radio/index.js';
import { FRONTS } from '../content/fronts/index.js';

export const CONTENT = { SORTIES, GOALS, DECISIONS, AIRCRAFT, REFITS, FAILURES, AIRFIELDS, PLACES, PLUME_STAGES, MEDALS, RADIO_LINES, FRONTS, goalsByKind: goalByKind, decisionsByKind: decisionByKind };

/** Check that every reference between content files resolves; returns a list of problems (empty is good). */
export function checkContent(content = CONTENT) {
  const problems = [];
  const has = (list, id) => list.some((entry) => entry.id === id);
  const point = (id) => has(content.AIRFIELDS, id) || has(content.PLACES, id);
  for (const sortie of content.SORTIES) {
    const where = `sortie ${sortie.order} (${sortie.id})`;
    if (!has(content.AIRCRAFT, sortie.aircraft)) problems.push(`${where}: unknown aircraft ${sortie.aircraft}`);
    if (!has(content.AIRFIELDS, sortie.origin)) problems.push(`${where}: unknown origin ${sortie.origin}`);
    if (!has(content.PLUME_STAGES, sortie.plume.stage)) problems.push(`${where}: unknown plume stage ${sortie.plume.stage}`);
    if (sortie.front !== undefined && !has(content.FRONTS ?? [], sortie.front)) problems.push(`${where}: unknown weather front ${sortie.front}`);
    for (const stage of sortie.stages) {
      if (!content.goalsByKind(stage.goal)) problems.push(`${where}: unknown goal kind ${stage.goal}`);
      for (const id of pointsNamedBy(stage)) if (!point(id)) problems.push(`${where}: stage "${stage.title}" names unknown point ${id}`);
    }
    for (const decision of sortie.decisions ?? []) {
      if (!content.decisionsByKind(decision.kind)) problems.push(`${where}: unknown decision kind ${decision.kind}`);
      if (decision.alternate && !has(content.AIRFIELDS, decision.alternate)) problems.push(`${where}: unknown alternate ${decision.alternate}`);
    }
  }
  const seen = new Set();
  for (const name of ['SORTIES', 'GOALS', 'DECISIONS', 'AIRCRAFT', 'REFITS', 'FAILURES', 'AIRFIELDS', 'PLACES', 'PLUME_STAGES', 'MEDALS', 'RADIO_LINES', 'FRONTS']) {
    for (const entry of content[name] ?? []) {
      const key = `${name}:${entry.id}`;
      if (seen.has(key)) problems.push(`duplicate id ${key}`);
      seen.add(key);
    }
  }
  return problems;
}

/** The sortie the player should fly next: the first one not yet completed, or the last. */
export function nextSortieFor(progress, content = CONTENT) {
  const done = progress && progress.sorties ? progress.sorties : {};
  return content.SORTIES.find((sortie) => !(done[sortie.id] && done[sortie.id].completed)) ?? content.SORTIES[content.SORTIES.length - 1];
}

function pointsNamedBy(stage) {
  const ids = [];
  for (const key of ['airfield', 'to', 'over', 'around']) if (typeof stage[key] === 'string') ids.push(stage[key]);
  if (stage.zone && stage.zone.at) ids.push(stage.zone.at);
  for (const gate of stage.gates ?? []) ids.push(gate.at);
  return ids;
}
