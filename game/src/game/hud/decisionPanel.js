// The DECISION panel: when the sortie puts a choice in front of the pilot it appears here with a
// countdown, the two options on keys 1 and 2, and what each one costs in fuel, time and pay, computed
// from the flight as it stands. Between decisions the panel shows what was chosen and what may come.
import { el, setText, setClass, panel } from './dom.js';
import { formatClock } from '../../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';

/** Build the panel; returns update(run). */
export function buildDecisionPanel(parent, decisionsByKind) {
  const { board, head } = panel(parent, 'hud-decision', 'DECISION');
  const question = el('div', 'hud-decision-q', '', board);
  const options = [0, 1].map((index) => {
    const row = el('div', 'hud-option', null, board);
    el('span', 'key', String(index + 1), row);
    const text = el('div', '', null, row);
    return { row, label: el('div', 'hud-option-label', '', text), cost: el('div', 'hud-option-cost', '', text) };
  });

  return (run) => {
    const open = run.desk.open;
    if (open) {
      setClass(board, 'panel hud-decision open');
      setText(head, `DECISION \u00b7 ${open.title}`);
      const lead = `${formatClock(Math.ceil(open.secondsLeft))} TO CHOOSE \u00b7 `;
      const asked = String(open.question);
      // The line holds about 42 characters: a longer question keeps only its last sentence, the ask itself.
      setText(question, lead + (lead.length + asked.length <= 42 ? asked : asked.split('. ').pop()));
      options.forEach((option, index) => {
        const choice = open.options[index];
        option.row.style.display = choice ? '' : 'none';
        if (!choice) return;
        setClass(option.row, open.suggested === index ? 'hud-option suggested' : 'hud-option');
        setText(option.label, choice.label);
        setText(option.cost, choice.consequence);
      });
      return;
    }
    setClass(board, 'panel hud-decision');
    const taken = run.desk.taken;
    const pending = (run.sortie.decisions ?? []).map((entry) => entry.kind).filter((kind) => !taken.some((done) => done.kind === kind));
    setText(head, `DECISIONS \u00b7 ${taken.length} TAKEN \u00b7 ${pending.length} AHEAD`);
    setText(question, pending.length > 0 ? 'STILL AHEAD ON THIS SORTIE:' : 'EVERY DECISION ON THIS SORTIE IS MADE');
    options.forEach((option, index) => {
      const last = taken[taken.length - 1 - index];
      const kind = pending[index];
      const ahead = kind ? titleOf(decisionsByKind, kind) : null;
      option.row.style.display = ahead || last ? '' : 'none';
      setClass(option.row, 'hud-option');
      if (ahead) {
        setText(option.label, ahead);
        setText(option.cost, 'keys 1 and 2 choose when it opens');
      } else if (last) {
        setText(option.label, `CHOSE ${last.label}`);
        setText(option.cost, `${titleOf(decisionsByKind, last.kind)} at ${formatClock(last.atSec)}${last.timedOut ? ' (timed out)' : ''}`);
      }
    });
  };
}

function titleOf(decisionsByKind, kind) {
  const decision = typeof decisionsByKind === 'function' ? decisionsByKind(kind) : decisionsByKind[kind];
  return decision ? decision.title : kind.toUpperCase().replace(/-/g, ' ');
}
