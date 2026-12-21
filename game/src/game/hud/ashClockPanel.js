// The ASH CLOCK panel: the time left before the ash closes the strip this sortie lands on, in the
// largest numerals on the left of the HUD, with how wide the plume is and how fast it is growing, and
// one chip per airstrip showing which are already closed and how long the others have.
import { closingOrder, clockUrgency, formatClock, plumeSummary } from '../../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';
import { el, setText, setClass, panel, rows } from './dom.js';

const URGENCY_CLASS = { open: 'good', soon: 'warn', now: 'bad', closed: 'bad' };

/** Build the panel; returns update(run). */
export function buildAshClockPanel(parent) {
  const { board, head } = panel(parent, 'hud-ash', 'ASH CLOCK');
  const row = el('div', 'hud-ash-row', null, board);
  const clock = el('div', 'big hud-ash-clock', '', row);
  const what = el('div', 'hud-ash-what', null, row);
  const closes = el('div', '', '', what);
  const size = el('div', 'unit', '', what);
  const strips = el('div', 'hud-ash-strips', null, board);
  const chips = rows(strips, (root) => ({ root: el('span', '', '', root) }));

  return (run) => {
    const summary = plumeSummary(run.clock);
    const left = run.stripClosesInSec;
    const urgency = clockUrgency(left);
    setText(head, `ASH CLOCK \u00b7 ${String(summary.name).toUpperCase()}`);
    setText(clock, urgency === 'closed' ? 'CLOSED' : formatClock(left));
    setClass(clock, `big hud-ash-clock ${URGENCY_CLASS[urgency]}`);
    const field = run.landingField.name.split(' ')[0].toUpperCase();
    setText(closes, urgency === 'closed' ? `${field} UNDER ASH` : `${field} CLOSES`);
    setText(size, `ASH ${summary.radiusKm.toFixed(1)} KM +${summary.growthKmPerMin.toFixed(2)}/MIN`);
    const order = closingOrder(run.clock, run.world.fields);
    const shown = chips(order.length);
    order.forEach((entry, index) => {
      const short = entry.field.name.split(' ')[0].toUpperCase();
      setText(shown[index].root, entry.closed ? `${short} \u2715` : `${short} ${formatClock(entry.sec)}`);
      setClass(shown[index].root, entry.closed ? 'bad' : URGENCY_CLASS[clockUrgency(entry.sec)]);
    });
  };
}
