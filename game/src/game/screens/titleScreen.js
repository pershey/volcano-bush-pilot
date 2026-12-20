// Title screen: the game's name, its one rule, how you win and lose, how much game there is
// (every count comes from game.counts) and the keys. Panels hug the left, right and bottom edges
// so the flight over the island behind them stays visible in the middle of the picture.
// Enter opens the hangar.
import { COUNTS_ON_ONE_LINE } from '../contentCounts.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

const CONTROLS = [
  ['W / S', 'Pitch'],
  ['A / D', 'Roll'],
  ['Q / E', 'Rudder'],
  ['Shift / Ctrl', 'Throttle'],
  ['F', 'Flaps'],
  ['B', 'Brakes'],
  ['Space', 'Drop'],
  ['C', 'View'],
  ['1 / 2', 'Decide'],
  ['P', 'Pause'],
];

function buildHeader(game) {
  const head = el('div', 'panel scr-title-head');
  head.append(el('h1', 'scr-title-name', 'KALDERRA AIRLIFT'));
  head.append(el('p', 'scr-title-rule', game.rule ?? ''));
  const terms = el('div', 'scr-title-terms');
  const win = el('div', 'scr-term');
  win.append(el('span', 'scr-term-tag good', 'WIN'), el('span', 'scr-term-text', game.win ?? ''));
  const lose = el('div', 'scr-term');
  lose.append(el('span', 'scr-term-tag bad', 'LOSE'), el('span', 'scr-term-text', game.lose ?? ''));
  terms.append(win, lose);
  head.append(terms);
  return head;
}

function buildControls() {
  const box = el('div', 'panel scr-title-keys');
  box.append(el('div', 'panel-title', 'CONTROLS'));
  const list = el('div', 'scr-keylist');
  for (const [keys, action] of CONTROLS) {
    const row = el('div', 'scr-keyrow');
    const caps = el('span', 'scr-keycaps');
    for (const part of keys.split(' / ')) caps.append(el('span', 'key', part));
    row.append(caps, el('span', 'scr-keyaction', action));
    list.append(row);
  }
  box.append(list);
  return box;
}

/** Tiles for content counts: a big number over its label. Shared look with the hangar. */
function buildCountTiles(counts, className) {
  const band = el('div', `scr-counts ${className}`);
  for (const c of counts.slice(0, COUNTS_ON_ONE_LINE)) {
    const tile = el('div', 'scr-count');
    tile.append(el('div', 'big scr-count-n', c.n), el('div', 'scr-count-label', c.label));
    band.append(tile);
  }
  return band;
}

/** Show the title screen in root; Enter calls game.actions.openHangar(). */
export function showTitleScreen(root, game) {
  const screen = el('div', 'scr-root scr-title');
  screen.append(buildHeader(game), buildControls());

  const foot = el('div', 'scr-title-foot');
  foot.append(buildCountTiles(game.counts ?? [], 'scr-counts-title'));
  const go = el('button', 'scr-go');
  go.type = 'button';
  go.append(el('span', 'key', 'ENTER'), el('span', 'scr-go-text', 'OPEN THE HANGAR'));
  go.addEventListener('click', () => game.actions?.openHangar?.());
  foot.append(go);
  screen.append(foot);
  root.append(screen);

  const onKey = (ev) => {
    if (ev.repeat) return;
    if (ev.code === 'Enter' || ev.code === 'NumpadEnter') {
      ev.preventDefault();
      game.actions?.openHangar?.();
    }
  };
  window.addEventListener('keydown', onKey);

  return {
    close() {
      window.removeEventListener('keydown', onKey);
      screen.remove();
    },
  };
}
