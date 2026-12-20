// Content counts: how much game there is, counted from the content lists themselves.
// The title and hangar screens show these numbers; nothing here is typed in by hand,
// so adding a content file to its index.js changes the number on screen.
// A missing list counts as zero rather than throwing.

const COUNTED = [
  ['SORTIES', 'SORTIES'],
  ['GOALS', 'GOAL KINDS'],
  ['DECISIONS', 'DECISIONS'],
  ['AIRCRAFT', 'AIRCRAFT'],
  ['REFITS', 'REFITS'],
  ['FAILURES', 'FAILURES'],
  ['AIRFIELDS', 'AIRSTRIPS'],
  ['PLUME_STAGES', 'ASH STAGES'],
  ['MEDALS', 'MEDALS'],
  ['RADIO_LINES', 'RADIO LINES'],
  ['PLACES', 'PLACES'],
];

/** Count every content list: [{ n, label }] in a fixed order. */
export function countContent(content) {
  const source = content ?? {};
  return COUNTED.map(([key, label]) => {
    const list = source[key];
    return { n: Array.isArray(list) ? list.length : 0, label };
  });
}

/** One line of counts, e.g. '12 SORTIES · 9 GOAL KINDS · ...'. */
export function countBandText(counts) {
  return (counts ?? []).map((c) => `${c.n} ${c.label}`).join(' \u00b7 ');
}
