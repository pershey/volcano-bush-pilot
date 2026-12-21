// The DAMAGE panel: one line for the handling of the whole aircraft, then each hurt part with its health
// as a number and a bar, and under it what the pilot now feels in the controls (the failure's annunciator
// caption rides on the row's tooltip). It reads the same damage state that is changing the flight model, so the words match.
import { damageReport, handlingSummary } from '../../2-fun-and-depth/16DamageFailuresOn10PartsChangeHandling.js';
import { el, setText, setClass, panel, rows, bar } from './dom.js';

/** Build the panel; returns update(run). */
export function buildDamagePanel(parent) {
  const { board, head } = panel(parent, 'hud-damage', 'DAMAGE CHANGES HANDLING');
  const summary = el('div', 'hud-damage-none', '', board);
  const list = el('div', '', null, board);
  const partRows = rows(list, (root) => {
    const row = el('div', 'hud-damage-row', null, root);
    const top = el('div', 'hud-damage-head', null, row);
    const name = el('span', 'hud-damage-name', '', top);
    const health = el('span', 'hud-damage-pct', '', top);
    const gauge = bar(top);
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
      setText(row.name, part.label);
      setClass(row.name, `hud-damage-name ${tone}`);
      setText(row.health, `${part.healthPct}%`);
      setClass(row.health, `hud-damage-pct ${tone}`);
      row.gauge(part.healthPct / 100, tone === 'bad' ? 'bad' : '');
      setText(row.feel, part.feel);
      if (row.root.title !== part.annunciator) row.root.title = part.annunciator;
    });
  };
}
