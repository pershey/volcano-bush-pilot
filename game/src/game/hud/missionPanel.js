// The MISSION panel: which sortie this is, every stage with the kind of goal it asks for, and the live
// checklist of the stage being flown. A sortie mixes goals of different kinds, and this panel is where
// the pilot sees them side by side: a climb, a pick-up, a run of gates, a landing.
import { missionChecklist } from '../../2-fun-and-depth/12MissionsWith9DifferentGoals.js';
import { el, setText, setClass, panel, rows } from './dom.js';

const MARK = { done: '\u2713', active: '\u25b6', todo: '\u00b7' };

/** Build the panel; returns update(run). */
export function buildMissionPanel(parent, sortieCount, goalKindCount) {
  const { board, head } = panel(parent, 'hud-mission', 'MISSION');
  const sortie = el('div', 'hud-mission-sortie', '', board);
  // The stages already flown fold into one line; the stage being flown and the ones after it keep a row each.
  const doneLine = el('div', 'hud-stage done hud-stage-folded', '', board);
  const stageList = el('div', '', null, board);
  const stageRows = rows(stageList, (root) => {
    const row = el('div', 'hud-stage', null, root);
    return { root: row, mark: el('span', 'hud-stage-mark', '', row), goal: el('span', 'hud-stage-goal', '', row), title: el('span', 'hud-stage-title', '', row) };
  });
  const checkList = el('div', '', null, board);
  const checkRows = rows(checkList, (root) => ({ root: el('div', 'hud-check', '', root) }));
  const foot = el('div', 'hud-mission-foot', '', board);

  return (run) => {
    const stages = missionChecklist(run.mission, run);
    setText(head, `MISSION \u00b7 SORTIE ${run.sortie.order} OF ${sortieCount}`);
    setText(sortie, run.sortie.title);
    const done = stages.filter((stage) => stage.status === 'done');
    const open = stages.filter((stage) => stage.status !== 'done');
    setText(doneLine, done.length > 0 ? `${MARK.done} ${done.map((stage) => String(stage.goalName).toUpperCase()).join(' \u00b7 ')}` : '');
    doneLine.style.display = done.length > 0 ? '' : 'none';
    const shown = stageRows(open.length);
    let active = null;
    open.forEach((stage, index) => {
      const row = shown[index];
      setClass(row.root, `hud-stage ${stage.status}`);
      setText(row.mark, MARK[stage.status] ?? MARK.todo);
      setText(row.goal, String(stage.goalName).toUpperCase());
      setText(row.title, stage.status === 'active' ? 'now' : stage.status === 'done' ? 'done' : 'next');
      if (stage.status === 'active') active = stage;
    });
    const lines = active ? active.lines.slice(0, 3) : [];
    const checks = checkRows(lines.length);
    lines.forEach((line, index) => {
      setClass(checks[index].root, line.done ? 'hud-check done' : 'hud-check');
      setText(checks[index].root, `${line.done ? '\u2611' : '\u2610'} ${line.text}`);
    });
    const stageNumber = Math.min(run.mission.stageIndex + 1, stages.length);
    setText(foot, `STAGE ${stageNumber} OF ${stages.length} \u00b7 ${goalKindsIn(stages)} OF ${goalKindCount} GOAL KINDS \u00b7 ${Math.round(run.payKr)} KR`);
  };
}

function goalKindsIn(stages) {
  return new Set(stages.map((stage) => stage.goalName)).size;
}
