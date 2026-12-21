// Sound that comes from the flight. Every voice is set from what the aircraft is doing this frame: the
// engine follows rpm and power, the wind follows airspeed, the horn follows the stall margin, the wheels
// follow the ground roll and the surface. One-shots answer the run's events (a touchdown thumps as hard
// as it sank), and on short final the height calls count the last feet down. Pure numbers.

export const SOUND_VOICES = { engine: ['saw', 'lowpass', 1.2], prop: ['noise', 'bandpass', 1.6], wind: ['noise', 'bandpass', 0.6], horn: ['square', 'lowpass', 0.7], wheels: ['noise', 'lowpass', 2], rattle: ['noise', 'lowpass', 4], grit: ['noise', 'highpass', 0.8] };

/** Every voice's { hz, gain, pulseHz, depth, cut }; around = { buffet, ashDensity, vneKt }. */
export function soundFromFlight(flight, around = {}) {
  const r = flight.read ?? {};
  const kt = num(r.trueKt ?? r.kt);
  const rpm = num(flight.rpm ?? r.rpm);
  const on = flight.crashed ? 0 : 1;
  const burning = on && flight.engineOn !== false && num(flight.fuelL, 1) > 0;
  const thr = clamp(num(flight.throttle), 0, 1);
  const rough = clamp(num(flight.mods?.vibration), 0, 1);
  const buffet = num(around.buffet);
  const speed = clamp(kt / Math.max(60, num(around.vneKt, 160)), 0, 1.3);
  const warn = on && !flight.onGround && kt > 15 ? clamp(1 - (num(r.stallMarginKt, 99) - 2) / 8, 0, 1) : 0;
  const roll = on && flight.onGround ? clamp(num(r.groundKt) / 70, 0, 1) : 0;
  const bump = BUMP[r.surface] ?? 1;
  const shake = Math.max(rough, buffet);
  const ash = clamp(num(around.ashDensity), 0, 1);
  const spin = clamp(rpm / 2600, 0, 1);
  return {
    engine: vo(18 + rpm / 30, on * (burning ? 0.1 + 0.16 * thr : 0.1 * spin), 5 + rough * 9, burning ? 0.05 + rough * 0.7 : 0.5, 180 + thr * 1100 + rpm * 0.15),
    prop: vo(260 + rpm * 0.32, on * spin * (0.03 + 0.07 * thr), rpm / 20, 0.55),
    wind: vo(220 + kt * 9, on * (0.22 * speed * speed + 0.06 * buffet), 0.4 + kt * 0.01, 0.25),
    horn: vo(840, warn && 0.035 + 0.035 * warn, flight.stalled ? 9 : 0.01, flight.stalled ? 0.6 : 0, 2400),
    wheels: vo(70 + roll * 260 + bump * 60, roll > 0.01 ? (0.05 + 0.12 * bump) * Math.sqrt(roll) : 0, 3 + roll * 16, 0.2 + 0.5 * bump),
    rattle: vo(140 + shake * 300, on * 0.12 * shake, 11 + rough * 8, 0.8),
    grit: vo(2600 + ash * 2400, on * 0.07 * ash * clamp(kt / 80, 0.2, 1.2), 0.7, 0.4),
  };
}

/** One-shots ({ shape, wave, hz, toHz, q, gain, sec, at }) for this frame's events. */
export function soundsForEvents(events) {
  return (events ?? []).flatMap((e) => (e && SHOTS[e.type] ? SHOTS[e.type](e) : [])).slice(0, 10);
}

/** Beeps as the wheels pass 100, 50, 20, 10 ft down on an approach: { ft, sounds } or null. */
export function heightCall(beforeFt, nowFt, armed) {
  const ft = armed && beforeFt > nowFt ? [100, 50, 20, 10].find((mark) => beforeFt > mark && nowFt <= mark) : 0;
  return ft ? { ft, sounds: [...'012'.slice(0, ft > 50 ? 1 : ft > 20 ? 2 : 3)].map((i) => tn(ft > 20 ? 1180 : 1480, 0, 0.05, 0.07, i * 0.11)) } : null;
}

const BUMP = { asphalt: 0.15, basalt: 0.45, grass: 0.6, sand: 0.7, gravel: 0.85 };
const num = (v, f = 0) => (Number.isFinite(v) ? v : f);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const vo = (hz, gain, pulseHz, depth, cut = 0) => ({ hz, gain, pulseHz, depth, cut });
const tn = (hz, toHz, gain, sec, at = 0, wave = 'sine') => ({ shape: 'tone', wave, hz, toHz: toHz || hz, gain, sec, at });
const nz = (hz, q, gain, sec, at = 0) => ({ shape: 'noise', hz, q, gain, sec, at });
const chime = (a, b, gain = 0.06, at = 0) => [tn(a, a, gain, 0.22, at), tn(b, b, gain, 0.3, at + 0.16)];
const thump = (sink, h = clamp(num(sink) / 900, 0.08, 1.2)) => [tn(90 + h * 40, 38, 0.12 + 0.28 * h, 0.18 + 0.2 * h), nz(300 + h * 500, 0.7, 0.05 + 0.2 * h, 0.08 + 0.12 * h)];
const chirp = (kt) => (num(kt) > 25 ? [nz(2300, 6, 0.05 + clamp(kt / 900, 0, 0.08), 0.12, 0.01), nz(1900, 8, 0.03, 0.09, 0.09)] : []);

const SHOTS = {
  touchdown: (e) => [...thump(e.sinkFpm), ...chirp(e.kt)],
  bounce: (e) => thump(num(e.sinkFpm) * 0.6),
  crash: () => [tn(70, 28, 0.5, 0.9), nz(500, 0.5, 0.4, 1.1), nz(1600, 1, 0.18, 0.6, 0.12)],
  'stall-warning': () => [0, 0.18].map((at) => tn(840, 0, 0.06, 0.12, at, 'triangle')),
  overspeed: () => [...'01234567'].map((i) => nz(3200, 3, 0.06, 0.03, i * 0.07)),
  'damage-taken': () => [nz(900, 0.8, 0.22, 0.25), tn(110, 50, 0.18, 0.3), ...chime(740, 740, 0.05, 0.35)],
  'fuel-bingo': () => chime(660, 660),
  'fuel-reserve': () => chime(660, 520),
  'strip-closing-soon': () => chime(494, 440),
  'fuel-out': () => chime(520, 390, 0.08),
  'crate-released': () => [tn(180, 70, 0.14, 0.2), nz(700, 1, 0.08, 0.12)],
  'crate-on-target': () => chime(784, 1047, 0.05),
  'crate-wide': () => chime(392, 330, 0.04),
  'gate-cleared': () => [tn(880, 1320, 0.06, 0.18)],
  'gate-missed': () => [tn(220, 160, 0.07, 0.3)],
  'radio-key': () => [nz(3500, 2, 0.05, 0.025), nz(2200, 0.5, 0.025, 0.14, 0.03)],
  'decision-offered': () => chime(587, 880),
  'final-approach': () => chime(1300, 1300, 0.04),
  'plume-inside': () => [nz(3800, 0.6, 0.08, 0.7)],
};
