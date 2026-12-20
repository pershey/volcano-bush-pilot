// The DAMAGE panel: every hurt part with its health, the annunciator caption of the failure that hurt
// it and what the pilot now feels in the controls, and one line for the handling of the whole aircraft.
// It reads the same damage state that is changing the flight model, so the words match the aircraft.
import { damageReport, handlingSummary } from '../../2-fun-and-depth/damageThatChangesHandling.js';
import { el, setText, setClass, panel, rows, bar } from './dom.js';

/** Build the panel; returns update(run). */
export function buildDamagePanel(parent) {
  const { board, head } = panel(parent, 'hud-damage', 'DAMAGE CHANGES HANDLING');
  const summary = el('div', 'hud-damage-none', '', board);
  const list = el('div', '', null, board);
  const partRows = rows(list, (root) => {
    const row = el('div', 'hud-damage-row', null, root);
    const top = el('div', 'hud-damage-head', null, row);
    const name = el('span', '', '', top);
    const health = el('span', '', '', top);
    const gauge = bar(row);
    const feel = el('div', 'hud-damage-feel', '', row);
    return { root: row, name, health, gauge, feel };
  });

  return (run) => {
    const report = damageReport(run.damage).slice(0, 3);
    setText(head, report.length > 0 ? `DAMAGE CHANGES HANDLING \u00b7 ${run.damage.active.length}` : 'DAMAGE CHANGES HANDLING');
    setText(summary, report.length > 0 ? handlingSummary(run.flight) : 'ALL PARTS SOUND \u00b7 HANDLING AS BUILT');
    setClass(summary, report.length > 0 ? 'hud-damage-none warn' : 'hud-damage-none');
    const shown = partRows(report.length);
    report.forEach((part, index) => {
      const row = shown[index];
      const tone = part.healthPct < 55 ? 'bad' : 'warn';
      setText(row.name, `${part.label} \u00b7 ${part.annunciator}`);
      setClass(row.name, tone);
      setText(row.health, `${part.healthPct}%`);
      row.gauge(part.healthPct / 100, tone === 'bad' ? 'bad' : '');
      setText(row.feel, part.feel);
    });
  };
}
