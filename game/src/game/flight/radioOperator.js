// The radio operator: hears the run's events, picks the line that answers each one and writes it to the
// radio log with the sortie's real numbers in it ({strip}, {clock}, {fuel}, {part}, {speed}, {sink}).
// The pick is deterministic: least-used line first, scaled by weight, ties broken by a hash of the
// sortie clock, so a replay of the same flight hears the same radio. One kind never repeats within 6 s.

const REPEAT_GAP_SEC = 6;
const ALIASES = { liftoff: 'takeoff' };

/** A radio operator over the content's radio lines; radio.log is [{ speaker, text, atSec, on, id }]. */
export function createRadio(lines) {
  const byOn = {};
  for (const line of lines) (byOn[line.on] ??= []).push(line);
  return { lines, byOn, log: [], uses: {}, lastByOn: {} };
}

/** Answers one event with one line (or none); returns the new log entry or null. */
export function keyRadio(radio, event, run) {
  const on = ALIASES[event.type] ?? event.type;
  const pool = radio.byOn[on];
  if (!pool || pool.length === 0) return null;
  const now = run.timeSec ?? 0;
  const last = radio.lastByOn[on];
  if (last !== undefined && now - last < REPEAT_GAP_SEC) return null;
  const open = pool.filter((line) => !(line.oncePerSortie && radio.uses[line.id]));
  if (open.length === 0) return null;
  const seed = Math.floor(now * 10) + radio.log.length * 31;
  let best = null;
  let bestScore = Infinity;
  for (const line of open) {
    const score = ((radio.uses[line.id] ?? 0) + 1) / Math.max(1, line.weight ?? 1) + hash(`${line.id}:${seed}`) * 0.5;
    if (score < bestScore) {
      best = line;
      bestScore = score;
    }
  }
  radio.uses[best.id] = (radio.uses[best.id] ?? 0) + 1;
  radio.lastByOn[on] = now;
  const entry = { speaker: best.speaker, text: fillLine(best.text, event, run), atSec: now, on, id: best.id };
  radio.log.push(entry);
  return entry;
}

/** Keys every event of this frame's run.events; returns the entries that were spoken. */
export function keyRadioEvents(radio, run) {
  const spoken = [];
  for (const event of run.events ?? []) {
    const entry = keyRadio(radio, event, run);
    if (entry) spoken.push(entry);
  }
  return spoken;
}

/** The one radio line the HUD should show now (spoken within holdSec), or null. */
export function latestRadio(radio, nowSec, holdSec = 6) {
  const entry = radio.log[radio.log.length - 1];
  if (!entry) return null;
  return nowSec - entry.atSec <= holdSec ? entry : null;
}

/** Fills a radio line's placeholders from the event and the run as it stands. */
export function fillLine(text, event, run) {
  const flight = run.flight ?? {};
  const read = flight.read ?? {};
  return text.replace(/\{(strip|clock|fuel|part|speed|sink)\}/g, (match, key) => {
    switch (key) {
      case 'strip':
        return stripName(event, run);
      case 'clock':
        return clockText(event, run);
      case 'fuel':
        return `${Math.max(0, Math.round(event.fuelL ?? flight.fuelL ?? 0))} litres`;
      case 'part':
        return partWords(event, run);
      case 'speed':
        return `${Math.round(event.kt ?? read.kt ?? 0)} knots`;
      case 'sink':
        return `${Math.round(event.sinkFpm ?? Math.max(0, -(read.vsFpm ?? 0)))} feet a minute`;
      default:
        return match;
    }
  });
}

function landingFieldId(event, run) {
  if (event.fieldId) return event.fieldId;
  if (event.runwayId && run.world && run.world.fieldById && run.world.fieldById(event.runwayId)) return event.runwayId;
  const mission = run.mission ?? {};
  if (mission.landingFieldId) return mission.landingFieldId;
  const stages = run.sortie && run.sortie.stages ? run.sortie.stages : [];
  for (let i = stages.length - 1; i >= 0; i--) if (stages[i].airfield) return stages[i].airfield;
  return run.sortie ? run.sortie.origin : null;
}

function stripName(event, run) {
  if (event.strip) return event.strip;
  const id = landingFieldId(event, run);
  const field = id && run.world && run.world.fieldById ? run.world.fieldById(id) : null;
  if (field && field.name) return field.name;
  return id ? id.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : 'the strip';
}

function clockText(event, run) {
  let sec = event.closesInSec;
  if (!Number.isFinite(sec)) {
    const id = landingFieldId(event, run);
    sec = id && run.tools && run.tools.closesInSec ? run.tools.closesInSec(id) : 0;
  }
  sec = Math.max(0, Math.round(sec));
  if (run.tools && run.tools.formatClock) return run.tools.formatClock(sec);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function partWords(event, run) {
  let part = event.part ?? (event.failure && event.failure.part);
  if (!part && run.damage && Array.isArray(run.damage.active) && run.damage.active.length) part = run.damage.active[run.damage.active.length - 1].part;
  if (!part) return 'airframe';
  return String(part).replace(/-/g, ' ');
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}
