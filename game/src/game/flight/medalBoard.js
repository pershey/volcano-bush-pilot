// The medal board: tests every medal of the content against a closed flight record. A medal is earned
// when every entry of its test.all passes ({ stat, min }, { stat, max } or { stat, is }). A stat the
// record does not have (null, for a landing that never happened) fails its test rather than passing.
// medalProgress shows each test with the number that was actually flown, for the debrief and the hangar.

const TIER_ORDER = { gold: 0, silver: 1, bronze: 2 };

/** The medals earned on this record, gold first. */
export function awardMedals(medals, record) {
  return medals.filter((medal) => medalProgress(medal, record).earned).sort((a, b) => (TIER_ORDER[a.tier] ?? 3) - (TIER_ORDER[b.tier] ?? 3));
}

/** Every test of one medal with its pass or fail and the record's actual value. */
export function medalProgress(medal, record) {
  const tests = (medal.test && medal.test.all ? medal.test.all : []).map((test) => {
    const actual = record[test.stat];
    return { stat: test.stat, need: needText(test), actual: actual === undefined ? null : actual, pass: passes(test, actual), known: test.stat in record };
  });
  return { id: medal.id, name: medal.name, tier: medal.tier, earned: tests.length > 0 && tests.every((t) => t.pass), tests };
}

/** The stats a medal list asks for that a record does not carry (empty when the record covers them all). */
export function missingStats(medals, record) {
  const missing = new Set();
  for (const medal of medals) for (const test of medal.test && medal.test.all ? medal.test.all : []) if (!(test.stat in record)) missing.add(test.stat);
  return [...missing];
}

function passes(test, actual) {
  if ('is' in test) return actual === test.is;
  if (actual === null || actual === undefined || !Number.isFinite(Number(actual)) || typeof actual === 'boolean') return false;
  const value = Number(actual);
  if ('min' in test && value < test.min) return false;
  if ('max' in test && value > test.max) return false;
  return true;
}

function needText(test) {
  if ('is' in test) return `${test.stat} is ${test.is}`;
  const parts = [];
  if ('min' in test) parts.push(`at least ${test.min}`);
  if ('max' in test) parts.push(`at most ${test.max}`);
  return `${test.stat} ${parts.join(' and ')}`;
}
