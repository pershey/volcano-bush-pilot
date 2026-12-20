// Content counts: how much game there is, counted from the content lists themselves.
// The title and hangar screens and the band under the flight HUD show these numbers; nothing here is
// typed in by hand, so adding a content file to its index.js changes the number on screen.
// A missing list counts as zero rather than throwing.

// In the order they are shown: what there is to fly first, then what there is to fly it with.
const COUNTED = [
  ['SORTIES', 'SORTIES'],
  ['FRONTS', 'FRONTS'],
  ['GOALS', 'GOAL KINDS'],
  ['AIRCRAFT', 'AIRCRAFT'],
  ['REFITS', 'REFITS'],
  ['FAILURES', 'FAILURES'],
  ['MEDALS', 'MEDALS'],
  ['RADIO_LINES', 'RADIO LINES'],
  ['DECISIONS', 'DECISIONS'],
  ['AIRFIELDS', 'AIRSTRIPS'],
  ['PLUME_STAGES', 'ASH STAGES'],
  ['PLACES', 'PLACES'],
];

/** How many items fit on one line of the band or one row of tiles at the title. */
export const COUNTS_ON_ONE_LINE = 11;

/**
 * Count every content list: [{ n, label }] in a fixed order. The first entry is the number of different
 * flights, every sortie under every weather front, followed by the two lists it is the product of.
 */
export function countContent(content) {
  const source = content ?? {};
  const counts = COUNTED.map(([key, label]) => {
    const list = source[key];
    return { n: Array.isArray(list) ? list.length : 0, label };
  });
  return [{ n: flightsCount(source), label: 'FLIGHTS' }, ...counts];
}

/** How many different flights there are: every sortie under every weather front. */
export function flightsCount(content) {
  const source = content ?? {};
  const n = (key) => (Array.isArray(source[key]) ? source[key].length : 0);
  return n('SORTIES') * n('FRONTS');
}

/** One line of counts, e.g. '60 FLIGHTS = 12 SORTIES x 5 FRONTS · 9 GOAL KINDS · ...', as many as fit. */
export function countBandText(counts) {
  const shown = (counts ?? []).slice(0, COUNTS_ON_ONE_LINE);
  let text = '';
  shown.forEach((c, index) => {
    const before = shown[index - 1];
    const joiner = !before ? '' : before.label === 'FLIGHTS' ? ' = ' : before.label === 'SORTIES' && c.label === 'FRONTS' ? ' \u00d7 ' : ' \u00b7 ';
    text += `${joiner}${c.n} ${c.label}`;
  });
  return text;
}
