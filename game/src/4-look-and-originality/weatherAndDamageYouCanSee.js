// Weather and damage you can see. The picture shows the flight's own state in the island's style:
// each weather front brings its own sky, the sun lays the aircraft's shadow on the ground under it, and
// a hurt engine trails smoke as dark as its damage. Rules only, no imports: game/world/ draws them.

/** How each weather front gathers its clouds (a front's `sky.gather`). */
export const CLOUD_GATHERINGS = { scattered: 'fair cumulus', onshore: 'a low deck on the south coast', 'lee-waves': 'lens clouds in the lee of Mount Varn', 'squall-line': 'towering cells with rain under them', streaks: 'streaks over blown dust' };

/** The sky a front asks for: its own `sky` block laid over a fair sky. */
export function skyForFront(front) {
  return { gather: 'scattered', clouds: 60, scatter: 1, baseM: 2100, widthM: 1300, puff: 0.8, stretch: 1, towers: false, shade: 1, driftMs: 2.5, rain: 0, dust: 0, tint: '#ffffff', tintAmount: 0, ...(front?.sky ?? {}) };
}

/** The smoke a damaged engine trails: more, darker, wider and longer lived as its health falls. */
export function smokeForDamage(health, throttle = 0.5) {
  const k = Math.min(1, (1 - health) / 0.6);
  return { rate: (10 + 22 * k) * (0.65 + 0.35 * throttle), life: 2.3 + 0.9 * k, a0: 0.6 + 0.35 * k, r0: 0.3, r1: 1.9 + 1.5 * k, dark: Math.min(1, 0.35 + k), rise: 0.7 };
}

/** How far down the sun's ray the shadow has to reach to find the ground from a height. */
export function sunShadowReachM(heightM, sunUp, mostM = 7000) {
  return Math.min(mostM, (heightM + 60) / Math.max(0.08, sunUp));
}
