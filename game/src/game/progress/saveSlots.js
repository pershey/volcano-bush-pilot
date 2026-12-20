// Progress and the save slot: which sorties are flown, the best pay and medals for each, the krona
// in the hangar purse, the refits bought and which are bolted to which aircraft.
// Kept in localStorage under one key; where storage is missing or refuses, the game plays on from
// memory and simply forgets on reload. The mutating helpers save after every change.

const SAVE_KEY = 'kalderra-airlift-save-v1';
const VERSION = 1;

let memoryCopy = null;

function storage() {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const probe = `${SAVE_KEY}-probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

function cleanNumber(value, fallback = 0) {
  return Number.isFinite(value) ? value : fallback;
}

function cleanRecord(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    completed: r.completed === true,
    attempts: Math.max(0, Math.floor(cleanNumber(r.attempts))),
    bestPayKr: Math.max(0, cleanNumber(r.bestPayKr)),
    medals: Array.isArray(r.medals) ? r.medals.filter((m) => typeof m === 'string') : [],
    lastGrade: typeof r.lastGrade === 'string' || Number.isFinite(r.lastGrade) ? r.lastGrade : null,
    // Weather fronts this sortie has been completed in; saves from before fronts simply have none yet.
    fronts: Array.isArray(r.fronts) ? r.fronts.filter((f) => typeof f === 'string') : [],
  };
}

function cleanProgress(raw) {
  const p = newProgress();
  if (!raw || typeof raw !== 'object' || raw.version !== VERSION) return p;
  p.krona = Math.max(0, cleanNumber(raw.krona));
  for (const [id, rec] of Object.entries(raw.sorties ?? {})) p.sorties[id] = cleanRecord(rec);
  p.ownedRefits = Array.isArray(raw.ownedRefits) ? raw.ownedRefits.filter((id) => typeof id === 'string') : [];
  for (const [aircraftId, slots] of Object.entries(raw.fitted ?? {})) {
    if (!slots || typeof slots !== 'object') continue;
    p.fitted[aircraftId] = {};
    for (const [slot, refitId] of Object.entries(slots)) {
      if (typeof refitId === 'string' && p.ownedRefits.includes(refitId)) p.fitted[aircraftId][slot] = refitId;
    }
  }
  return p;
}

function sortieRecord(progress, sortieId) {
  if (!progress.sorties[sortieId]) progress.sorties[sortieId] = cleanRecord(null);
  return progress.sorties[sortieId];
}

function isOrderReached(progress, order, sorties) {
  // Every sortie flown before `order` must be complete; order 1 (or less) is always reached.
  return (sorties ?? []).every((s) => s.order >= order || progress.sorties[s.id]?.completed === true);
}

/** A fresh career: no krona, nothing flown, nothing bought. */
export function newProgress() {
  return { version: VERSION, krona: 0, sorties: {}, ownedRefits: [], fitted: {} };
}

/** Read the save slot (or the in-memory copy when storage is unavailable). */
export function loadProgress() {
  const s = storage();
  if (!s) return cleanProgress(memoryCopy);
  try {
    const text = s.getItem(SAVE_KEY);
    return cleanProgress(text ? JSON.parse(text) : null);
  } catch {
    return newProgress();
  }
}

/** Write progress to the save slot; always keeps an in-memory copy. Returns true when it reached storage. */
export function saveProgress(progress) {
  memoryCopy = JSON.parse(JSON.stringify(progress));
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(SAVE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

/** Fold one flown sortie into progress: keep the best pay and every medal, add the pay to the purse. */
export function recordSortieResult(progress, summary) {
  const rec = sortieRecord(progress, summary.sortieId);
  const pay = Math.max(0, Math.round(cleanNumber(summary.payKr)));
  rec.attempts += 1;
  if (summary.completed) rec.completed = true;
  if (summary.completed && pay > rec.bestPayKr) rec.bestPayKr = pay;
  for (const id of summary.medals ?? []) if (!rec.medals.includes(id)) rec.medals.push(id);
  if (summary.completed && typeof summary.frontId === 'string' && !rec.fronts.includes(summary.frontId)) rec.fronts.push(summary.frontId);
  if (summary.landingGrade !== undefined && summary.landingGrade !== null) rec.lastGrade = summary.landingGrade;
  progress.krona += pay;
  saveProgress(progress);
  return rec;
}

/** The lowest-order sortie is always open; every later one opens once the one before it is complete. */
export function isSortieUnlocked(progress, sortie, sorties) {
  const list = sorties ?? [];
  const before = list.filter((s) => s.order < sortie.order);
  if (before.length === 0) return true;
  const previous = before.reduce((a, b) => (b.order > a.order ? b : a));
  return progress.sorties[previous.id]?.completed === true;
}

/** An aircraft joins the hangar once the sortie numbered unlockSortie can be flown. */
export function isAircraftUnlocked(progress, aircraft, sorties) {
  return isOrderReached(progress, cleanNumber(aircraft.unlockSortie, 1), sorties);
}

/** A refit goes on sale once the sortie numbered unlockSortie can be flown. */
export function isRefitUnlocked(progress, refit, sorties) {
  return isOrderReached(progress, cleanNumber(refit.unlockSortie, 1), sorties);
}

/** Pay for a refit from the purse. Returns { ok, reason }; reason is a short capitalised word when not ok. */
export function buyRefit(progress, refit) {
  if (progress.ownedRefits.includes(refit.id)) return { ok: false, reason: 'OWNED' };
  if (progress.krona < refit.costKr) return { ok: false, reason: 'SHORT' };
  progress.krona -= refit.costKr;
  progress.ownedRefits.push(refit.id);
  saveProgress(progress);
  return { ok: true, reason: 'BOUGHT' };
}

/** Fit an owned refit to an aircraft (replacing whatever held that slot) or take it off if fitted. */
export function toggleRefit(progress, aircraftId, refit) {
  if (!progress.ownedRefits.includes(refit.id)) return { ok: false, fitted: false };
  const slots = progress.fitted[aircraftId] ?? (progress.fitted[aircraftId] = {});
  const fitted = slots[refit.slot] !== refit.id;
  if (fitted) slots[refit.slot] = refit.id;
  else delete slots[refit.slot];
  saveProgress(progress);
  return { ok: true, fitted };
}

/** The refit objects currently fitted to an aircraft, one per slot at most. */
export function fittedRefits(progress, aircraftId, refits) {
  const slots = progress.fitted[aircraftId] ?? {};
  const ids = Object.values(slots);
  return (refits ?? []).filter((r) => ids.includes(r.id));
}
