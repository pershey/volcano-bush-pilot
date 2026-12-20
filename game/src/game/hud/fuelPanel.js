// The FUEL PLANNING panel: litres on board, the burn the engine is really making, minutes and
// kilometres left, and the one sum that matters, worked out every frame from the flight itself:
// fuel on board minus fuel to the strip equals the margin, set against the bingo and reserve lines,
// with the verdict. Range is at the speed being flown now.
import { el, setText, setClass, panel, bar } from './dom.js';

const STATE_CLASS = { OK: 'good', BINGO: 'warn', RESERVE: 'bad', SHORT: 'bad', DRY: 'bad' };

/** Build the panel; returns update(run). */
export function buildFuelPanel(parent) {
  const { board } = panel(parent, 'hud-fuel', 'FUEL PLANNING');
  const row = el('div', 'hud-fuel-row', null, board);
  const litres = el('span', 'big', '', row);
  el('span', 'unit', 'L', row);
  const sub = el('span', 'hud-fuel-sub', '', row);
  const gauge = bar(board);
  const sum = el('div', 'hud-fuel-sum', '', board);
  const verdict = el('div', 'hud-fuel-verdict', '', board);

  return (run) => {
    const plan = run.fuel;
    const tone = STATE_CLASS[plan.state] ?? 'good';
    setText(litres, Math.round(plan.remainingL));
    setClass(litres, `big ${tone === 'good' ? '' : tone}`);
    setText(sub, `BURN ${Math.round(plan.burnLph)} L/H \u00b7 ${Math.round(plan.enduranceMin)} MIN \u00b7 ${Math.round(plan.rangeKm)} KM`);
    gauge(plan.remainingL / Math.max(plan.maxFuelL, 1), tone === 'good' ? 'good' : tone === 'warn' ? '' : 'bad');
    setText(sum, plan.line);
    setText(verdict, plan.verdict);
    setClass(verdict, `hud-fuel-verdict ${tone}`);
  };
}
