// Front 3: Varn Fall Wind. Cold air spills off the shoulders of Mount Varn in sharp, short bursts,
// so the wind arrives in hammer blows with a little sink behind each one.
export default {
  id: 'varn-fall-wind',
  order: 3,
  name: 'Varn Fall Wind',
  summary: 'Cold air tumbles off the mountain in hard gusts every few seconds; hold extra speed on final.',
  windKtAdd: 0,
  windKtMul: 1.2,
  veerDeg: -20,
  gustKt: 12,
  gustPeriodSec: 9,
  downdraftMs: 1,
  payMul: 1.3,
  // Drawn only: rows of smooth lens clouds standing across the wind in the mountain's lee, a few
  // torn scraps of cloud racing between them.
  sky: { gather: 'lee-waves', clouds: 40, scatter: 0.3, baseM: 2000, widthM: 2000, puff: 0.26, stretch: 3, towers: false, shade: 0.95, driftMs: 1, rain: 0, dust: 0, tint: '#b8c6d4', tintAmount: 0.1 },
};
