// Hangar screen, the stop before every sortie: the content counts across the top, the sortie board
// on the left, and on the right the sortie's aircraft with its spec bars and the refits it can take.
// Every number shown comes from game.content, game.progress or the refit workshop. The middle of the
// picture stays open for the aircraft parked on the apron behind. Up/Down pick a sortie, number keys
// buy or fit refits, Enter opens the briefing, Escape goes back to the title.
import { resolveSpec, describeModify } from '../flight/refitWorkshop.js';
import {
  isSortieUnlocked, isAircraftUnlocked, isRefitUnlocked, buyRefit, toggleRefit, fittedRefits,
} from '../progress/saveSlots.js';

const REFIT_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function kr(n) {
  return `${Math.round(n).toLocaleString('en-GB')} KR`;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function goalName(goals, kind) {
  const goal = (goals ?? []).find((g) => g.id === kind);
  return goal?.name ?? kind.replace(/-/g, ' ');
}

function rangeKm(spec) {
  if (!(spec.burnLphCruise > 0)) return 0;
  return (spec.maxFuelL / spec.burnLphCruise) * spec.cruiseKt * 1.852;
}

// [label, value(spec), unit]; bar lengths are against the largest value across the whole hangar.
const BARS = [
  ['CRUISE', (s) => s.cruiseKt, 'KT'],
  ['STALL', (s) => s.stallKt, 'KT'],
  ['RANGE', rangeKm, 'KM'],
  ['PAYLOAD', (s) => s.payloadKg, 'KG'],
  ['FUEL', (s) => s.maxFuelL, 'L'],
];

function buildCounts(counts) {
  const band = el('div', 'scr-counts scr-counts-hangar');
  for (const c of counts.slice(0, 9)) {
    const tile = el('div', 'scr-count');
    tile.append(el('div', 'big scr-count-n', c.n), el('div', 'scr-count-label', c.label));
    band.append(tile);
  }
  return band;
}

/** Show the hangar in root; params.sortieId preselects a sortie. */
export function showHangarScreen(root, game, params = {}) {
  const content = game.content ?? {};
  const sorties = content.SORTIES ?? [];
  const aircraftList = content.AIRCRAFT ?? [];
  const refits = content.REFITS ?? [];
  const progress = game.progress;
  let index = Math.max(0, sorties.findIndex((s) => s.id === params.sortieId));
  let notice = '';

  const screen = el('div', 'scr-root scr-hangar');
  const board = el('div', 'panel scr-board');
  const side = el('div', 'panel scr-side');
  const foot = el('div', 'scr-foot');
  screen.append(buildCounts(game.counts ?? []), board, side, foot);
  root.append(screen);

  const maxOf = BARS.map(([, fn]) => Math.max(1, ...aircraftList.map((a) => fn(resolveSpec(a, [])) || 0)));

  function renderBoard() {
    board.replaceChildren(el('div', 'panel-title', 'SORTIE BOARD'));
    const list = el('div', 'scr-sortie-list');
    sorties.forEach((sortie, i) => {
      const unlocked = isSortieUnlocked(progress, sortie, sorties);
      const rec = progress.sorties[sortie.id];
      const row = el('div', `scr-sortie${i === index ? ' is-selected' : ''}${unlocked ? '' : ' is-locked'}`);
      const top = el('div', 'scr-sortie-top');
      top.append(el('span', 'scr-sortie-no', pad2(sortie.order)), el('span', 'scr-sortie-name', sortie.title));
      let status;
      if (!unlocked) status = el('span', 'scr-sortie-state', 'LOCKED');
      else if (rec?.completed) status = el('span', 'scr-sortie-state good', `\u2713 BEST ${kr(rec.bestPayKr)}`);
      else status = el('span', 'scr-sortie-state warn', rec?.attempts ? 'RETRY' : 'OPEN');
      top.append(status, el('span', 'scr-sortie-pay', kr(sortie.payKr)));
      const craft = aircraftList.find((a) => a.id === sortie.aircraft);
      const goals = (sortie.stages ?? []).map((st) => goalName(content.GOALS, st.goal)).join(' › ');
      const sub = el('div', 'scr-sortie-sub', `${craft?.name ?? sortie.aircraft}  ·  ${goals}`);
      row.append(top, sub);
      row.addEventListener('click', () => select(i));
      list.append(row);
    });
    board.append(list);
  }

  function renderBars(spec) {
    const bars = el('div', 'scr-bars');
    BARS.forEach(([label, fn, unit], i) => {
      const value = fn(spec) || 0;
      const row = el('div', 'scr-bar');
      const track = el('div', 'scr-bar-track');
      const fill = el('div', 'scr-bar-fill');
      fill.style.width = `${Math.min(100, (value / maxOf[i]) * 100).toFixed(1)}%`;
      track.append(fill);
      row.append(el('span', 'scr-bar-label', label), track, el('span', 'scr-bar-value', `${Math.round(value)} ${unit}`));
      bars.append(row);
    });
    return bars;
  }

  function renderRefits(craft) {
    const wrap = el('div', 'scr-refits');
    const head = el('div', 'scr-refits-head');
    head.append(el('span', 'panel-title', 'REFITS'), el('span', 'scr-krona', `KRONA ${kr(progress.krona)}`));
    wrap.append(head);
    const open = refits.filter((r) => isRefitUnlocked(progress, r, sorties));
    const grid = el('div', 'scr-refit-grid');
    const fittedIds = fittedRefits(progress, craft.id, refits).map((r) => r.id);
    open.forEach((refit, i) => {
      const owned = progress.ownedRefits.includes(refit.id);
      const fitted = fittedIds.includes(refit.id);
      const tile = el('div', `scr-refit${fitted ? ' is-fitted' : ''}${owned ? ' is-owned' : ''}`);
      const top = el('div', 'scr-refit-top');
      if (REFIT_KEYS[i]) top.append(el('span', 'key', REFIT_KEYS[i]));
      top.append(el('span', 'scr-refit-name', refit.name));
      let state;
      if (fitted) state = el('span', 'scr-refit-state good', 'FITTED');
      else if (owned) state = el('span', 'scr-refit-state', 'OWNED');
      else state = el('span', `scr-refit-state ${progress.krona >= refit.costKr ? 'warn' : 'bad'}`, kr(refit.costKr));
      top.append(state);
      tile.append(top, el('div', 'scr-refit-mods', `${refit.slot.toUpperCase()} · ${describeModify(refit).join(', ')}`));
      tile.addEventListener('click', () => useRefit(refit));
      grid.append(tile);
    });
    wrap.append(grid);
    const locked = refits.length - open.length;
    if (locked > 0) wrap.append(el('div', 'scr-refit-more', `${locked} MORE REFITS OPEN WITH LATER SORTIES`));
    if (notice) wrap.append(el('div', 'scr-notice', notice));
    return wrap;
  }

  function renderSide() {
    side.replaceChildren();
    const sortie = sorties[index];
    const craft = sortie && aircraftList.find((a) => a.id === sortie.aircraft);
    if (!craft) {
      side.append(el('div', 'panel-title', 'NO AIRCRAFT'));
      return;
    }
    const spec = resolveSpec(craft, fittedRefits(progress, craft.id, refits));
    const card = el('div', 'scr-craft');
    const name = el('div', 'scr-craft-name', craft.name);
    if (!isAircraftUnlocked(progress, craft, sorties)) name.append(el('span', 'scr-craft-lock bad', ' LOCKED'));
    card.append(name, el('div', 'label scr-craft-role', craft.role ?? ''), renderBars(spec));
    const quirks = el('ul', 'scr-quirks');
    for (const q of craft.quirks ?? []) quirks.append(el('li', null, q));
    card.append(quirks);
    side.append(card, renderRefits(craft));
  }

  function renderFoot() {
    foot.replaceChildren();
    for (const [key, text] of [['↑↓', 'SORTIE'], ['1-0', 'REFIT'], ['ENTER', 'BRIEFING'], ['ESC', 'TITLE']]) {
      const item = el('span', 'scr-foot-item');
      item.append(el('span', 'key', key), el('span', null, text));
      foot.append(item);
    }
    foot.append(el('span', 'scr-foot-krona', `KRONA ${kr(progress.krona)}`));
  }

  function render() {
    renderBoard();
    renderSide();
    renderFoot();
  }

  function select(i) {
    if (sorties.length === 0) return;
    index = (i + sorties.length) % sorties.length;
    notice = '';
    render();
    board.querySelector('.is-selected')?.scrollIntoView?.({ block: 'nearest' });
  }

  function useRefit(refit) {
    const craft = aircraftList.find((a) => a.id === sorties[index]?.aircraft);
    if (!craft) return;
    if (!progress.ownedRefits.includes(refit.id)) {
      const result = buyRefit(progress, refit);
      notice = result.ok ? `BOUGHT ${refit.name.toUpperCase()}` : result.reason === 'SHORT' ? `NOT ENOUGH KRONA FOR ${refit.name.toUpperCase()}` : '';
      if (result.ok) toggleRefit(progress, craft.id, refit);
    } else {
      const result = toggleRefit(progress, craft.id, refit);
      notice = result.fitted ? `FITTED ${refit.name.toUpperCase()}` : `REMOVED ${refit.name.toUpperCase()}`;
    }
    render();
  }

  function openBriefing() {
    const sortie = sorties[index];
    if (!sortie) return;
    if (!isSortieUnlocked(progress, sortie, sorties)) {
      notice = 'FINISH THE SORTIE BEFORE THIS ONE FIRST';
      render();
      return;
    }
    game.actions?.openBriefing?.(sortie.id);
  }

  const onKey = (ev) => {
    if (ev.code === 'ArrowUp' || ev.code === 'KeyW') select(index - 1);
    else if (ev.code === 'ArrowDown' || ev.code === 'KeyS') select(index + 1);
    else if (ev.repeat) return;
    else if (ev.code === 'Enter' || ev.code === 'NumpadEnter') openBriefing();
    else if (ev.code === 'Escape') game.actions?.openTitle?.();
    else if (/^(Digit|Numpad)\d$/.test(ev.code)) {
      const slot = REFIT_KEYS.indexOf(ev.code.slice(-1));
      const open = refits.filter((r) => isRefitUnlocked(progress, r, sorties));
      if (open[slot]) useRefit(open[slot]);
    } else return;
    ev.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  render();

  return {
    close() {
      window.removeEventListener('keydown', onKey);
      screen.remove();
    },
  };
}
