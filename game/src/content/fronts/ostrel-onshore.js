// Front 2: Ostrel Onshore. The afternoon sea breeze off the south coast swings the wind round and
// stiffens it, so every strip gets a crosswind it did not have in the morning.
export default {
  id: 'ostrel-onshore',
  order: 2,
  name: 'Ostrel Onshore',
  summary: 'Sea air pours in off the south coast, veering the wind across the strips and leaning on every final.',
  windKtAdd: 6,
  windKtMul: 1,
  veerDeg: 70,
  gustKt: 4,
  gustPeriodSec: 14,
  downdraftMs: 0,
  payMul: 1.15,
  // Drawn only: a low, wide deck of sea stratus banked over the south coast, a clear sky inland.
  sky: { gather: 'onshore', clouds: 56, scatter: 0.3, baseM: 1500, widthM: 2600, puff: 0.3, stretch: 1.5, towers: false, shade: 0.86, driftMs: 4, rain: 0, dust: 0, tint: '#9fb4bf', tintAmount: 0.18 },
};
