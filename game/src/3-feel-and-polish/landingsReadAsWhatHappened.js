// Landings read as what happened: turns one touchdown into a grade, a column of measured numbers and a
// sentence that says what the wheels actually did (how hard, how fast, how far off the line, how much
// strip was left). The debrief prints it; the medals read its points; landingAdvice names the next fix.
// Imports nothing: the touchdown event, the strip and its runway-relative position are passed in.

const GRADES = ['HEAVY', 'HEAVY', 'FIRM', 'SOLID', 'FEATHERED'];
const VERDICT = ['good', 'ok', 'bad', 'bad'];
const SURFACE_WORDS = { asphalt: 'asphalt', gravel: 'gravel', basalt: 'basalt', grass: 'grass', sand: 'sand', meadow: 'meadow', heath: 'heath', beach: 'beach', scree: 'scree', ashcap: 'ash crust' };

/** Reads one touchdown into { grade, points 0..4, headline, lines, sentence } with the numbers behind it. */
export function readLanding(input) {
  const td = input.touchdown ?? {};
  const field = input.field ?? null;
  const rel = input.rel ?? null;
  const limits = input.limits ?? {};
  const maxSink = limits.maxSinkFpm ?? 500;
  const gearSink = Math.max(limits.gearStrengthFpm ?? 700, maxSink);
  const stallKt = limits.stallKt ?? 45;
  const sink = Math.max(0, td.sinkFpm ?? 0);
  const kt = td.airKt ?? td.kt ?? 0;
  const ratio = stallKt > 0 ? kt / stallKt : 1;
  const bounces = input.bounces ?? 0;
  const rolloutM = Math.max(0, input.rolloutM ?? 0);
  const crossKt = Math.abs(input.crosswindKt ?? 0);
  const onStrip = !!(field && rel && rel.onRunway);
  const halfWidth = field ? field.widthM / 2 : 10;
  const lengthM = field ? field.lengthM : 0;
  const offsetM = rel ? rel.rightOfCentreM : 0;
  const centreM = Math.abs(offsetM);
  const side = offsetM >= 0 ? 'right' : 'left';
  const pastM = rel ? rel.pastThresholdM : 0;
  const leftAtTouchM = rel ? rel.remainingM : 0;
  const leftAfterM = leftAtTouchM - rolloutM;
  const ranOff = onStrip && input.stoppedOnRunway === false;

  const levels = {
    sink: sink <= maxSink * 0.5 ? 0 : sink <= maxSink ? 1 : sink <= gearSink ? 2 : 3,
    speed: ratio < 0.95 ? 2 : ratio < 1.05 ? 1 : ratio <= 1.3 ? 0 : ratio <= 1.5 ? 1 : 2,
    centre: !rel ? 3 : centreM <= halfWidth * 0.25 ? 0 : centreM <= halfWidth * 0.6 ? 1 : centreM <= halfWidth ? 2 : 3,
    numbers: !rel || pastM < -4 ? 3 : pastM <= lengthM * 0.35 ? 0 : pastM <= lengthM * 0.55 ? 1 : 2,
    bounces: Math.min(3, bounces),
    rollout: ranOff ? 3 : leftAfterM < lengthM * 0.08 ? 1 : 0,
  };
  let worst = 'sink';
  for (const key of Object.keys(levels)) if (levels[key] > levels[worst]) worst = key;
  const poor = Object.values(levels).filter((v) => v >= 2).length;
  let points = Math.max(0, 4 - levels[worst] - (poor > 1 ? 1 : 0));
  let grade = GRADES[points];
  if (!onStrip) {
    grade = 'OFF THE STRIP';
    points = 0;
    worst = 'strip';
  } else if (ranOff) {
    grade = 'OVERRAN';
    points = Math.min(points, 1);
    worst = 'rollout';
  }

  const fieldName = field ? field.name : 'open ground';
  const surface = SURFACE_WORDS[td.surface] ?? td.surface ?? 'ground';
  const headline = !onStrip ? `Down off the strip near ${fieldName}` : ranOff ? `Ran off the end at ${fieldName}` : `${titleCase(grade)} on ${fieldName}`;
  const lines = [
    { label: 'SINK RATE', value: String(Math.round(sink)), unit: 'fpm', note: `limit ${Math.round(maxSink)}`, verdict: VERDICT[levels.sink] },
    { label: 'TOUCHDOWN SPEED', value: String(Math.round(kt)), unit: 'kt', note: `${ratio.toFixed(2)} x stall`, verdict: VERDICT[levels.speed] },
    { label: 'CENTRE LINE', value: rel ? centreM.toFixed(1) : '--', unit: rel ? `m ${side === 'right' ? 'R' : 'L'}` : 'm', note: field ? `edge at ${halfWidth.toFixed(0)} m` : 'no strip', verdict: VERDICT[levels.centre] },
    { label: 'PAST THE NUMBERS', value: rel ? String(Math.round(pastM)) : '--', unit: 'm', note: field ? `of ${Math.round(lengthM)} m` : 'no strip', verdict: VERDICT[levels.numbers] },
    { label: 'BOUNCES', value: String(bounces), unit: '', note: bounces ? 'back in the air' : 'stayed down', verdict: VERDICT[levels.bounces] },
    { label: 'ROLLOUT', value: String(Math.round(rolloutM)), unit: 'm', note: onStrip ? (ranOff ? 'past the end' : `${Math.max(0, Math.round(leftAfterM))} m to spare`) : surface, verdict: VERDICT[levels.rollout] },
    { label: 'CROSSWIND', value: String(Math.round(crossKt)), unit: 'kt', note: crossKt >= 12 ? 'strong' : crossKt >= 6 ? 'some' : 'light', verdict: crossKt >= 12 ? 'bad' : crossKt >= 6 ? 'ok' : 'good' },
  ];
  const facts = { sink, maxSink, gearSink, kt, stallKt, ratio, bounces, rolloutM, crossKt, centreM, side, pastM, lengthM, halfWidth, leftAtTouchM, leftAfterM, fieldName, surface, onStrip, ranOff };
  const sentence = describe(worst, levels, facts);
  return { grade, points, headline, lines, sentence, worst, levels, facts };
}

/** One sentence naming the single thing to fix on the next approach, from a readLanding result. */
export function landingAdvice(reading) {
  const f = reading.facts ?? {};
  const levelOfWorst = reading.levels ? reading.levels[reading.worst] ?? 0 : 0;
  if (reading.worst === 'strip') {
    return 'Line up on the extended centre line from a mile out and do not let the wheels down until the threshold is under the nose.';
  }
  if (reading.worst === 'rollout' && f.ranOff) {
    return `Touch down in the first third and brake hard once the tail settles; this strip is only ${Math.round(f.lengthM)} m long.`;
  }
  if (levelOfWorst === 0) {
    return f.crossKt >= 6 ? `Nothing to fix; keep holding that wing down into a ${Math.round(f.crossKt)} kt crosswind the same way.` : 'Nothing to fix; fly the next one exactly like that.';
  }
  switch (reading.worst) {
    case 'sink':
      return `Ease the throttle back slower and raise the nose in the last ten metres so the sink comes under ${Math.round(f.maxSink)} fpm.`;
    case 'speed':
      return f.ratio > 1 ? `Cross the threshold nearer ${Math.round(f.stallKt * 1.2)} kt; the extra ${Math.round(f.kt - f.stallKt * 1.2)} kt is runway you float away.` : `Keep ${Math.round(f.stallKt * 1.15)} kt until the flare; you were sitting on the stall at ${Math.round(f.kt)} kt.`;
    case 'centre':
      return `Lower the upwind wing and hold the nose straight with rudder so you track the line instead of drifting ${f.side}.`;
    case 'numbers':
      return `Start the descent earlier and plant it before ${Math.round(f.lengthM * 0.3)} m; floating eats the strip you need to stop.`;
    case 'bounces':
      return 'When it bounces, hold the attitude and add a little power instead of pushing; let it settle once.';
    case 'rollout':
      return `Land in the first third so you keep more than ${Math.round(f.lengthM * 0.1)} m of strip in front of you.`;
    default:
      return 'Fly a steady, stable final and the rest follows.';
  }
}

function describe(worst, levels, f) {
  const spare = Math.max(0, Math.round(f.leftAfterM));
  const sinkText = `${Math.round(f.sink)} fpm`;
  if (worst === 'strip') {
    return `Touched down at ${Math.round(f.kt)} kt and ${sinkText} on ${f.surface}, off the runway${f.fieldName !== 'open ground' ? ` at ${f.fieldName}` : ''}, and rolled ${Math.round(f.rolloutM)} m before stopping.`;
  }
  if (worst === 'rollout' && f.ranOff) {
    return `Touched down ${Math.round(f.pastM)} m past the numbers at ${Math.round(f.kt)} kt with ${Math.round(f.leftAtTouchM)} m left, needed ${Math.round(f.rolloutM)} m and ran off the far end.`;
  }
  if (levels[worst] === 0) {
    return `Settled at ${sinkText} and ${Math.round(f.kt)} kt, ${f.centreM.toFixed(1)} m off the centre line, and stopped with ${spare} m of strip to spare.`;
  }
  switch (worst) {
    case 'sink': {
      const over = f.sink - f.maxSink;
      const head = over > 0 ? `Came down at ${sinkText}, ${Math.round(over)} over the ${Math.round(f.maxSink)} fpm limit` : `Came down firmly at ${sinkText}, inside the ${Math.round(f.maxSink)} fpm limit`;
      const tail = f.bounces ? `, and bounced ${times(f.bounces)} before the wheels stayed down` : f.sink > f.gearSink ? ', harder than the gear is built to take' : `, then stopped with ${spare} m left`;
      return `${head}${tail}.`;
    }
    case 'speed':
      return f.ratio > 1 ? `Arrived at ${Math.round(f.kt)} kt, ${f.ratio.toFixed(1)} times the stall speed, and used ${Math.round(f.rolloutM)} m of roll with ${spare} m left.` : `Ran out of airspeed: the wheels met the ${f.surface} at ${Math.round(f.kt)} kt, below the ${Math.round(f.stallKt)} kt stall, at ${sinkText}.`;
    case 'centre':
      return `Touched ${f.centreM.toFixed(1)} m ${f.side} of the centre line with ${Math.max(0, f.halfWidth - f.centreM).toFixed(1)} m of ${f.surface} before the edge, at ${sinkText}.`;
    case 'numbers':
      return `Floated ${Math.round(f.pastM)} m past the numbers before touching, leaving ${spare} m of the ${Math.round(f.lengthM)} m strip after the rollout.`;
    case 'bounces':
      return `Met the strip at ${sinkText} and bounced ${times(f.bounces)}, touching first ${Math.round(f.pastM)} m past the numbers.`;
    case 'rollout':
      return `Rolled ${Math.round(f.rolloutM)} m and stopped with only ${spare} m of the ${Math.round(f.lengthM)} m strip in front of the nose.`;
    default:
      return `Touched down at ${sinkText} and ${Math.round(f.kt)} kt.`;
  }
}

function times(n) {
  return n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
}

function titleCase(word) {
  return word.charAt(0) + word.slice(1).toLowerCase();
}
