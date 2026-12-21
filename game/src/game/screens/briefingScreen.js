// Briefing screen: one sortie laid out before take-off. The left panel tells the job (brief, stages
// with their goal names and key numbers, the decisions to expect); the right panel lists what you fly
// with (front, wind, the ash stage and how fast it spreads, fuel, cargo, pay, the strip's clock).
// Names come from game.content; a missing GOALS or DECISIONS list falls back to the kind ids.
// Left and right pick the weather front, Enter flies the sortie in it, Escape goes back to the hangar.
import { resolveSpec } from '../flight/refitWorkshop.js';
import { startWeatherFront, windLine } from '../../2-fun-and-depth/5WeatherFrontsMake60Flights.js';
import { fittedRefits } from '../progress/saveSlots.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function clock(sec) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function plain(kind) {
  return String(kind ?? '').replace(/-/g, ' ');
}

function nameOf(content, id) {
  const hit = [...(content.AIRFIELDS ?? []), ...(content.PLACES ?? [])].find((p) => p.id === id);
  return hit?.name ?? plain(id);
}

/** One line of the numbers that matter for a stage, per goal kind. */
function stageLine(content, st) {
  const n = (id) => nameOf(content, id);
  switch (st.goal) {
    case 'ring-gates': {
      const gates = st.gates ?? [];
      const alts = gates.map((g) => g.altM);
      return `${gates.length} gates · ${Math.min(...alts)}-${Math.max(...alts)} m · first at ${n(gates[0]?.at)}`;
    }
    case 'airdrop':
      return `${st.crates} crate${st.crates === 1 ? '' : 's'} on ${n(st.zone?.at)} · below ${st.maxAglM} m AGL · under ${st.maxKt} kt`;
    case 'precision-landing':
      return `${n(st.airfield)} · sink under ${st.maxSinkFpm} fpm`;
    case 'medevac-pickup':
      return `${st.patients} patient${st.patients === 1 ? '' : 's'} at ${n(st.airfield)} · ${st.loadSeconds} s to load`;
    case 'plume-sample':
      return `${st.seconds} s inside the ash · ${st.minAltM}-${st.maxAltM} m`;
    case 'survey-orbit':
      return `${st.radiusM} m around ${n(st.around)} · ${st.altM} m · ${st.seconds} s`;
    case 'low-pass':
      return `over ${n(st.over)} · below ${st.maxAglM} m AGL · ${st.lengthM} m long`;
    case 'ferry-climb':
      return `to ${n(st.to)} · above ${st.minAltM} m`;
    case 'dead-stick':
      return `engine off · glide to ${n(st.airfield)}`;
    default:
      return Object.entries(st).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${v}`).join(' · ');
  }
}

function fact(label, value, cls) {
  const row = el('div', 'scr-fact');
  row.append(el('span', 'label scr-fact-label', label), el('span', `scr-fact-value${cls ? ` ${cls}` : ''}`, value));
  return row;
}

function buildJob(game, sortie) {
  const content = game.content ?? {};
  const job = el('div', 'panel scr-job');
  const head = el('div', 'scr-job-head');
  head.append(el('span', 'scr-job-no', `SORTIE ${String(sortie.order).padStart(2, '0')}`), el('h2', 'scr-job-title', sortie.title));
  job.append(head, el('p', 'scr-job-brief', sortie.brief ?? ''));

  job.append(el('div', 'panel-title', 'STAGES'));
  const stages = el('ol', 'scr-stages');
  (sortie.stages ?? []).forEach((st, i) => {
    const goal = (content.GOALS ?? []).find((g) => g.id === st.goal);
    const li = el('li', 'scr-stage');
    const top = el('div', 'scr-stage-top');
    top.append(el('span', 'scr-stage-no', i + 1), el('span', 'scr-stage-title', st.title), el('span', 'scr-stage-goal', (goal?.name ?? plain(st.goal)).toUpperCase()));
    li.append(top, el('div', 'scr-stage-line', stageLine(content, st)));
    stages.append(li);
  });
  job.append(stages);

  job.append(el('div', 'panel-title', 'DECISIONS TO EXPECT'));
  const calls = el('ul', 'scr-calls');
  for (const d of sortie.decisions ?? []) {
    const def = (content.DECISIONS ?? []).find((x) => x.id === d.kind);
    const li = el('li', 'scr-call');
    const fallback = plain(d.kind).replace(/\b\w/g, (c) => c.toUpperCase());
    li.append(el('span', 'scr-call-title', def?.title ?? fallback));
    const extra = d.alternate ? `Alternate: ${nameOf(content, d.alternate)}` : def?.question ?? '';
    if (extra) li.append(el('span', 'scr-call-note', extra));
    calls.append(li);
  }
  job.append(calls);
  return job;
}

function buildKit(game, sortie, params, front) {
  const content = game.content ?? {};
  const kit = el('div', 'panel scr-kit');
  const craft = (content.AIRCRAFT ?? []).find((a) => a.id === sortie.aircraft);
  const fitted = craft && game.progress ? fittedRefits(game.progress, craft.id, content.REFITS ?? []) : [];
  const spec = craft ? resolveSpec(craft, fitted) : {};
  const stage = (content.PLUME_STAGES ?? []).find((p) => p.id === sortie.plume?.stage);
  const startMin = sortie.plume?.clockStartMin ?? 0;

  kit.append(el('div', 'panel-title', 'AIRCRAFT'));
  kit.append(el('div', 'scr-kit-craft', craft?.name ?? plain(sortie.aircraft)));
  kit.append(el('div', 'scr-kit-refits', fitted.length ? `Refits: ${fitted.map((r) => r.name).join(', ')}` : 'No refits fitted'));

  kit.append(el('div', 'panel-title', 'CONDITIONS'));
  const wind = sortie.wind ?? {};
  if (front) {
    // The picked front, its wind and gusts, and its pay rate, side by side; arrows change it.
    const weather = startWeatherFront(front, wind);
    const row = fact('FRONT', `\u25c0 ${String(front.name).toUpperCase()} \u25b6 \u00b7 PAY x${weather.payMul.toFixed(2)}`, weather.payMul > 1 ? 'warn' : '');
    if (front.summary) row.title = front.summary;
    kit.append(row);
    kit.append(fact('WIND', windLine(weather)));
  } else {
    kit.append(fact('WIND', `${String(wind.fromDeg ?? 0).padStart(3, '0')}° / ${wind.kt ?? 0} KT`));
  }
  kit.append(fact('START', `${plain(sortie.start).toUpperCase()} · ${nameOf(content, sortie.origin)} · ${plain(sortie.timeOfDay).toUpperCase()}`));
  if (stage) {
    const radius = stage.radiusKm + stage.growthKmPerMin * startMin;
    kit.append(fact('ASH', `${stage.name.toUpperCase()} (STAGE ${stage.order})`, 'warn'));
    kit.append(fact('ASH RADIUS', `${radius.toFixed(1)} KM · +${stage.growthKmPerMin.toFixed(2)} KM/MIN`));
  }

  kit.append(el('div', 'panel-title', 'LOAD'));
  const max = Number.isFinite(spec.maxFuelL) ? ` / ${Math.round(spec.maxFuelL)}` : '';
  kit.append(fact('FUEL', `${sortie.fuelL}${max} L`));
  kit.append(fact('CARGO', `${sortie.cargo?.name ?? '-'} · ${sortie.cargo?.kg ?? 0} KG`));
  kit.append(fact('PAY', `${Math.round(sortie.payKr ?? 0).toLocaleString('en-GB')} KR`, 'good'));

  if (Number.isFinite(params.closesInSec)) {
    const box = el('div', 'scr-closes');
    box.append(el('div', 'label', 'YOUR STRIP CLOSES IN'), el('div', 'big scr-closes-n', clock(params.closesInSec)));
    kit.append(box);
  }
  return kit;
}

/** Show the briefing for params.sortieId; arrows pick the front, Enter calls game.actions.fly(sortieId, { front }). */
export function showBriefingScreen(root, game, params = {}) {
  const sorties = game.content?.SORTIES ?? [];
  const sortie = sorties.find((s) => s.id === params.sortieId) ?? sorties[0];
  const fronts = game.content?.FRONTS ?? [];
  const wanted = params.frontId ?? 'settled-air';
  let frontIndex = Math.max(0, fronts.findIndex((f) => f.id === wanted));
  const screen = el('div', 'scr-root scr-briefing');
  let kit = null;
  if (sortie) {
    kit = buildKit(game, sortie, params, fronts[frontIndex]);
    screen.append(buildJob(game, sortie), kit);
  }
  const pickFront = (step) => {
    if (!sortie || fronts.length < 2) return;
    frontIndex = (frontIndex + step + fronts.length) % fronts.length;
    const fresh = buildKit(game, sortie, params, fronts[frontIndex]);
    kit.replaceWith(fresh);
    kit = fresh;
  };

  const foot = el('div', 'scr-foot');
  const keys = [['ENTER', 'FLY'], ['ESC', 'HANGAR']];
  if (fronts.length > 1) keys.unshift(['\u2190 \u2192', 'FRONT']);
  for (const [key, text] of keys) {
    const item = el('span', 'scr-foot-item');
    item.append(el('span', 'key', key), el('span', null, text));
    foot.append(item);
  }
  screen.append(foot);
  root.append(screen);

  const onKey = (ev) => {
    if (ev.repeat) return;
    if ((ev.code === 'Enter' || ev.code === 'NumpadEnter') && sortie) game.actions?.fly?.(sortie.id, fronts[frontIndex] ? { front: fronts[frontIndex].id } : {});
    else if (ev.code === 'ArrowLeft') pickFront(-1);
    else if (ev.code === 'ArrowRight') pickFront(1);
    else if (ev.code === 'Escape') game.actions?.openHangar?.();
    else return;
    ev.preventDefault();
  };
  window.addEventListener('keydown', onKey);

  return {
    close() {
      window.removeEventListener('keydown', onKey);
      screen.remove();
    },
  };
}
