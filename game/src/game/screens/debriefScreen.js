// The debrief: what the last sortie came to. A result band across the top, WHAT HAPPENED bottom left (the
// landing grade and its measured numbers, or the crash and its cause), SORTIE RECORD bottom right (pay,
// medals, discipline, fuel, the ash margin) and the keys along the bottom. The top middle stays open so
// the aircraft stopped on the strip, or the smoking wreck, shows through from the 3D scene behind.
import { landingAdvice } from '../../3-feel-and-polish/landingsReadAsWhatHappened.js';
import { closeRecord } from '../flight/flightRecord.js';
import { awardMedals } from '../flight/medalBoard.js';

const STYLE_ID = 'dbf-style';

/** Shows the debrief of game.lastRun inside root; returns { close() }. */
export function showDebriefScreen(root, game, params = {}) {
  attachStyle();
  const run = params.run ?? game.lastRun;
  const screen = el('div', 'dbf-root');
  if (!run) {
    screen.append(el('div', 'panel dbf-band', [el('div', 'dbf-result dbf-failed', 'NO SORTIE FLOWN')]));
    root.append(screen);
    return { close: () => screen.remove() };
  }
  const record = run.record && !run.record.closed ? closeRecord(run.record, run) : run.record ?? {};
  const medals = run.medals ?? awardMedals(game.content && game.content.MEDALS ? game.content.MEDALS : [], record);
  const won = run.over === 'complete';

  screen.append(resultBand(run, won));
  const lower = el('div', 'dbf-lower');
  lower.append(run.crash ? crashPanel(run.crash) : landingPanel(run), recordPanel(run, record, medals));
  screen.append(lower, keyRow());
  root.append(screen);

  const onKey = (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const actions = game.actions ?? {};
    if (key === 'enter' && actions.flyNext) actions.flyNext();
    else if (key === 'r' && actions.retry) actions.retry();
    else if (key === 'h' && actions.openHangar) actions.openHangar();
    else return;
    event.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  return {
    close() {
      window.removeEventListener('keydown', onKey);
      screen.remove();
    },
  };
}

function resultBand(run, won) {
  const band = el('div', 'panel dbf-band');
  const title = run.sortie ? `${run.sortie.order ? `${String(run.sortie.order).padStart(2, '0')} \u00b7 ` : ''}${run.sortie.title}` : '';
  band.append(
    el('div', `dbf-result ${won ? 'dbf-complete' : 'dbf-failed'}`, won ? 'SORTIE COMPLETE' : 'SORTIE FAILED'),
    el('div', 'dbf-sortie', title),
    el('div', 'dbf-reason', run.overReason ?? ''),
  );
  return band;
}

function landingPanel(run) {
  const panel = el('div', 'panel dbf-what');
  panel.append(el('div', 'panel-title', 'WHAT HAPPENED'));
  const reading = run.landing;
  if (!reading) {
    panel.append(el('div', 'dbf-grade dbf-grade-none', 'NO LANDING'), el('p', 'dbf-sentence', run.overReason ?? 'The sortie ended in the air.'));
    return panel;
  }
  const tone = reading.points >= 3 ? 'good' : reading.points === 2 ? 'warn' : 'bad';
  const head = el('div', 'dbf-gradebox');
  head.append(el('div', `dbf-grade ${tone}`, reading.grade), el('div', 'dbf-headline', [el('span', 'label', 'LANDING'), el('span', 'dbf-points', `${reading.points} / 4`), el('span', 'dbf-sub', reading.headline)]));
  panel.append(head);
  const list = el('div', 'dbf-lines');
  for (const line of reading.lines) {
    const cls = line.verdict === 'good' ? 'good' : line.verdict === 'ok' ? 'warn' : 'bad';
    list.append(el('div', `dbf-line dbf-${line.verdict}`, [
      el('span', 'label dbf-line-label', line.label),
      el('span', `big dbf-line-value ${cls}`, line.value),
      el('span', 'unit dbf-line-unit', line.unit ?? ''),
      el('span', 'dbf-line-note', line.note ?? ''),
    ]));
  }
  panel.append(list, el('p', 'dbf-sentence', reading.sentence), el('p', 'dbf-advice', [el('span', 'label', 'NEXT TIME'), el('span', '', reading.advice ?? landingAdvice(reading))]));
  return panel;
}

function crashPanel(crash) {
  const panel = el('div', 'panel dbf-what dbf-crash');
  panel.append(el('div', 'panel-title', 'WHAT HAPPENED'), el('div', 'dbf-grade bad', crash.headline), el('p', 'dbf-cause', crash.cause));
  const list = el('div', 'dbf-lines dbf-crash-lines');
  for (const line of crash.lines) list.append(el('div', 'dbf-line', [el('span', 'label dbf-line-label', line.label), el('span', 'dbf-crash-value', line.value)]));
  panel.append(list, el('p', 'dbf-sentence', crash.sentence), el('p', 'dbf-advice', [el('span', 'label', 'WHAT WOULD HAVE SAVED IT'), el('span', '', crash.lesson)]));
  return panel;
}

function recordPanel(run, record, medals) {
  const panel = el('div', 'panel dbf-record');
  panel.append(el('div', 'panel-title', 'SORTIE RECORD'));

  const pay = el('div', 'dbf-pay');
  for (const note of run.payNotes ?? []) pay.append(el('div', 'dbf-pay-note', note));
  pay.append(el('div', 'dbf-pay-total', [el('span', 'label', 'PAID'), el('span', 'big', formatKr(run.payKr ?? record.payKr ?? 0)), el('span', 'unit', 'kr')]));
  panel.append(pay);

  const medalBox = el('div', 'dbf-medals');
  medalBox.append(el('div', 'label', medals.length ? `MEDALS \u00b7 ${medals.length}` : 'MEDALS'));
  if (medals.length === 0) medalBox.append(el('div', 'dbf-medal-none', 'None this time.'));
  // The six best medals are listed, gold first; a very good flight earns more than the board has room for.
  const tierRank = { gold: 0, silver: 1, bronze: 2 };
  const shown = medals.slice().sort((a, b) => (tierRank[a.tier] ?? 3) - (tierRank[b.tier] ?? 3)).slice(0, 6);
  for (const medal of shown) medalBox.append(el('div', `dbf-medal dbf-tier-${medal.tier}`, [el('span', 'dbf-medal-dot', ''), el('span', 'dbf-medal-name', medal.name), el('span', 'dbf-medal-tier', medal.tier.toUpperCase())]));
  if (medals.length > shown.length) medalBox.append(el('div', 'dbf-medal-none', `and ${medals.length - shown.length} more.`));
  panel.append(medalBox);

  const grid = el('div', 'dbf-stats');
  const throttlePct = Math.round(record.throttleSmoothPct ?? 0);
  const turnPct = Math.round(record.coordinatedPct ?? 0);
  grid.append(
    stat('THROTTLE DISCIPLINE', String(throttlePct), '%', tone(throttlePct, 80, 60)),
    stat('TURN DISCIPLINE', String(turnPct), '%', tone(turnPct, 80, 60)),
    stat('FUEL LEFT', String(Math.round(record.fuelLeftL ?? 0)), 'L', record.landedOnReserve ? 'warn' : record.fuelLeftL > 0.5 ? 'good' : 'bad'),
    stat('ASH CLOCK MARGIN', record.marginToClosureSec === null || record.marginToClosureSec === undefined ? '--' : clock(record.marginToClosureSec), '', record.marginToClosureSec === null || record.marginToClosureSec === undefined ? 'bad' : tone(record.marginToClosureSec, 60, 15)),
  );
  panel.append(grid);
  return panel;
}

function keyRow() {
  const row = el('div', 'dbf-keys');
  for (const [key, label] of [['ENTER', 'NEXT SORTIE'], ['R', 'RETRY'], ['H', 'HANGAR']]) row.append(el('span', 'dbf-keyhint', [el('span', 'key', key), el('span', 'label', label)]));
  return row;
}

function stat(label, value, unit, cls) {
  return el('div', 'dbf-stat', [el('span', 'label', label), el('span', `big ${cls}`, value), el('span', 'unit', unit)]);
}

function tone(value, good, ok) {
  return value >= good ? 'good' : value >= ok ? 'warn' : 'bad';
}

function clock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function formatKr(kr) {
  return Math.round(kr).toLocaleString('en-US');
}

function el(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (Array.isArray(content)) node.append(...content);
  else if (content !== undefined && content !== null) node.textContent = String(content);
  return node;
}

function attachStyle() {
  if (document.getElementById(STYLE_ID)) return;
  const link = document.createElement('link');
  link.id = STYLE_ID;
  link.rel = 'stylesheet';
  link.href = new URL('../../../styles/debrief.css', import.meta.url).href;
  document.head.append(link);
}
