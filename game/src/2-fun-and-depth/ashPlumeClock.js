// The ash plume clock: the one rule of Kalderra Airlift. Mount Varn's ash footprint grows and drifts
// every minute, and each airstrip closes the moment the footprint reaches it, crater outward. The clock
// answers the questions a pilot keeps asking: how long until my strip closes, am I inside the ash, and
// which strips are still open if I divert. Nothing here is scripted; it is all geometry on the footprint.
// Imports nothing.

export const ASH_RULE = 'THE ASH SPREADS EVERY MINUTE. FLY THE SORTIE AND LAND BEFORE YOUR STRIP CLOSES.';
export const ASH_WIN = 'WIN: finish every stage and stop on an open strip.';
export const ASH_LOSE = 'LOSE: crash, run the tanks dry, or let the ash close your strip.';

/** Start the clock for a sortie: a plume stage, minutes already run, and where the crater is. */
export function startAshPlumeClock(stage, clockStartMin, crater) {
  const clock = { stage, crater, elapsedSec: (clockStartMin ?? 0) * 60, footprint: { x: crater.x, z: crater.z, radiusM: 0 }, ceilingM: stage.ceilingM, closedIds: [] };
  placeFootprint(clock, clock.elapsedSec, clock.footprint);
  return clock;
}

/** Let time pass: the footprint drifts down-wind and widens. */
export function advanceAshClock(clock, dt) {
  clock.elapsedSec += dt;
  placeFootprint(clock, clock.elapsedSec, clock.footprint);
  return clock;
}

/** Where the ash is for an aircraft at a point: inside or not, metres to the edge, how thick. */
export function ashAt(clock, x, y, z) {
  const { footprint, stage } = clock;
  const edgeDistM = Math.hypot(x - footprint.x, z - footprint.z) - footprint.radiusM;
  const inside = edgeDistM < 0 && y < clock.ceilingM;
  const depth = inside ? Math.min(1, -edgeDistM / 700) : 0;
  return { inside, edgeDistM, density: inside ? stage.ashDensity * (0.35 + 0.65 * depth) : 0 };
}

/** Seconds until the footprint reaches a point on the ground: 0 if it already has, Infinity if it never will. */
export function closesInSec(clock, point) {
  const { footprint } = clock;
  const drift = driftVelocity(clock.stage);
  const grow = (clock.stage.growthKmPerMin * 1000) / 60;
  const dx = footprint.x - point.x;
  const dz = footprint.z - point.z;
  const c = dx * dx + dz * dz - footprint.radiusM * footprint.radiusM;
  if (c <= 0) return 0;
  const a = drift.x * drift.x + drift.z * drift.z - grow * grow;
  const b = 2 * (dx * drift.x + dz * drift.z - footprint.radiusM * grow);
  if (Math.abs(a) < 1e-9) return b < 0 ? -c / b : Infinity;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return Infinity;
  const root = (-b - Math.sqrt(disc)) / (2 * a);
  return root > 0 ? root : Infinity;
}

/** Every strip with the seconds it has left, soonest first: the order the island shuts down in. */
export function closingOrder(clock, fields) {
  return fields
    .map((field) => ({ field, sec: closesInSec(clock, field), closed: closesInSec(clock, field) <= 0 }))
    .sort((p, q) => p.sec - q.sec);
}

/** Strips that have closed since the last call, so the game can announce each one once. */
export function newlyClosed(clock, fields) {
  const fresh = [];
  for (const field of fields) {
    if (!clock.closedIds.includes(field.id) && closesInSec(clock, field) <= 0) {
      clock.closedIds.push(field.id);
      fresh.push(field);
    }
  }
  return fresh;
}

/** How pressing a remaining time is: the HUD colours the clock with this. */
export function clockUrgency(sec) {
  if (sec <= 0) return 'closed';
  if (sec < 45) return 'now';
  if (sec < 120) return 'soon';
  return 'open';
}

/** Seconds as m:ss, the way every clock on the HUD shows time. */
export function formatClock(sec) {
  if (!Number.isFinite(sec)) return '--:--';
  const whole = Math.max(0, Math.floor(sec));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The footprint's radius in kilometres and how fast it is growing, for the briefing and the HUD. */
export function plumeSummary(clock) {
  return { radiusKm: clock.footprint.radiusM / 1000, growthKmPerMin: clock.stage.growthKmPerMin, minutes: clock.elapsedSec / 60, name: clock.stage.name };
}

function placeFootprint(clock, sec, out) {
  const drift = driftVelocity(clock.stage);
  out.x = clock.crater.x + drift.x * sec;
  out.z = clock.crater.z + drift.z * sec;
  out.radiusM = clock.stage.radiusKm * 1000 + ((clock.stage.growthKmPerMin * 1000) / 60) * sec;
  return out;
}

function driftVelocity(stage) {
  const rad = (stage.driftDeg * Math.PI) / 180;
  const speed = (stage.driftKmPerMin * 1000) / 60;
  return { x: Math.sin(rad) * speed, z: -Math.cos(rad) * speed };
}
