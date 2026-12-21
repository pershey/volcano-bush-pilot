// Sortie decisions: the moments where the pilot has to choose, with the cost of each choice worked
// out from the live run. The desk watches only the kinds the sortie lists, holds at most one open
// decision, counts it down from 14 seconds and takes the first option when time runs out.
// Imports nothing of ours: the decision lookup arrives as an argument.

const DECIDE_SEC = 14;
const QUIET_AFTER_SEC = 3;

/** Build the desk for a sortie: one entry per listed decision; decisionsByKind is a function, a map or the list. */
export function openSortieDecisions(sortie, decisionsByKind) {
  const lookup = lookupFrom(decisionsByKind);
  const entries = (sortie.decisions ?? []).map((listed) => {
    const decision = lookup(listed.kind);
    if (!decision) throw new Error(`No decision registered for kind "${listed.kind}"`);
    // Each entry gets its own copy of the params, with a memo the decision may keep notes in.
    return { kind: listed.kind, decision, params: { ...listed, memo: {} }, offers: 0, closed: false };
  });
  return { entries, open: null, openEntry: null, taken: [], quietSec: 0 };
}

/** Each frame: count down the open decision and take a key press, or look for a new one to offer. */
export function watchDecisions(desk, run, dt) {
  if (desk.open) {
    const entry = desk.openEntry;
    if (entry.decision.withdrawWhen && entry.decision.withdrawWhen(run, entry.params)) {
      desk.open = null;
      desk.openEntry = null;
      desk.quietSec = QUIET_AFTER_SEC;
      return;
    }
    desk.open.options = entry.decision.options(run, entry.params);
    desk.open.secondsLeft = Math.max(0, desk.open.secondsLeft - dt);
    const choose = run.pilot ? run.pilot.choose : null;
    if (choose === 0 || choose === 1) takeDecision(desk, run, choose);
    else if (desk.open.secondsLeft <= 0) takeDecision(desk, run, 0, true);
    return;
  }
  if (desk.quietSec > 0) {
    desk.quietSec = Math.max(0, desk.quietSec - dt);
    return;
  }
  if (run.over) return;
  for (const entry of desk.entries) {
    if (entry.closed) continue;
    if (!entry.decision.offerWhen(run, entry.params)) continue;
    entry.offers += 1;
    desk.openEntry = entry;
    desk.open = {
      kind: entry.kind,
      title: entry.decision.title,
      question: entry.decision.question,
      options: entry.decision.options(run, entry.params),
      secondsLeft: DECIDE_SEC,
      suggested: entry.decision.autoPick(run, entry.params),
    };
    run.tools.push('decision-offered', { kind: entry.kind, title: entry.decision.title });
    return;
  }
}

/** Take option 0 or 1 of the open decision: change the run, log it, close the desk for a moment. */
export function takeDecision(desk, run, index, timedOut = false) {
  if (!desk.open || (index !== 0 && index !== 1)) return null;
  const entry = desk.openEntry;
  const options = entry.decision.options(run, entry.params);
  const label = options[index].label;
  entry.decision.take(run, entry.params, index);
  const maxOffers = entry.decision.maxOffers ?? 1;
  // Only a go-around style choice (option 1 of a repeatable decision) leaves the entry open.
  entry.closed = entry.offers >= maxOffers || !(maxOffers > 1 && index === 1);
  const taken = { kind: entry.kind, label, index, atSec: run.timeSec ?? 0, timedOut };
  desk.taken.push(taken);
  run.record = run.record ?? {};
  run.record.decisionsTaken = (run.record.decisionsTaken ?? 0) + 1;
  run.tools.push('decision-taken', { kind: entry.kind, label, index, timedOut, consequence: options[index].consequence });
  desk.open = null;
  desk.openEntry = null;
  desk.quietSec = QUIET_AFTER_SEC;
  return taken;
}

/** The autopilot's pick for the open decision, or null when nothing is open. */
export function suggestedChoice(desk, run) {
  if (!desk.open) return null;
  return desk.openEntry.decision.autoPick(run, desk.openEntry.params);
}

function lookupFrom(decisionsByKind) {
  if (typeof decisionsByKind === 'function') return decisionsByKind;
  if (Array.isArray(decisionsByKind)) return (kind) => decisionsByKind.find((decision) => decision.id === kind) ?? null;
  if (decisionsByKind instanceof Map) return (kind) => decisionsByKind.get(kind) ?? null;
  return (kind) => (decisionsByKind && decisionsByKind[kind]) ?? null;
}
