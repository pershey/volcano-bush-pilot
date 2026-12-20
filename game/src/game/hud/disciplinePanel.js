// The DISCIPLINE panel: throttle discipline and turn discipline, one line each. A line gives the
// multiplier the pilot's streak has earned, what the pilot is doing right now in words, and the share
// of the flight flown cleanly. The two multipliers together are the pay multiplier the debrief applies.
import { disciplineMultiplier } from '../../2-fun-and-depth/turnDiscipline.js';
import { el, setText, setClass, panel, verdictClass } from './dom.js';

/** Build the panel; returns update(run). */
export function buildDisciplinePanel(parent) {
  const { board, head } = panel(parent, 'hud-discipline', 'THROTTLE AND TURN DISCIPLINE');
  const throttle = line(board, 'THROTTLE');
  const turn = line(board, 'TURN');

  return (run) => {
    const t = run.throttle;
    const u = run.turn;
    setText(head, `THROTTLE AND TURN DISCIPLINE \u00b7 PAY \u00d7${disciplineMultiplier(t, u)}`);
    setText(throttle.mult, `\u00d7${t.multiplier}`);
    setText(throttle.note, t.note);
    setClass(throttle.note, `hud-disc-note ${verdictClass(t.grade)}`);
    setText(throttle.stats, `${t.smoothPct}% \u00b7 ${Math.floor(t.streakSec)} S`);
    setText(turn.mult, `\u00d7${u.multiplier}`);
    setText(turn.note, u.note);
    setClass(turn.note, `hud-disc-note ${verdictClass(u.grade)}`);
    setText(turn.stats, `${u.coordinatedPct}% \u00b7 ${Math.floor(u.streakSec)} S`);
  };
}

function line(parent, name) {
  const root = el('div', 'hud-disc-line', null, parent);
  el('span', 'hud-disc-name', name, root);
  const mult = el('span', 'hud-disc-mult good', '', root);
  const note = el('span', 'hud-disc-note', '', root);
  const stats = el('span', 'hud-disc-stats', '', root);
  return { mult, note, stats };
}
