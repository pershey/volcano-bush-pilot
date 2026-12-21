// Front 4: Cinder Squall. Grey rain with ash in it rolls off the lava plain: quick gusts, a wind that
// keeps swinging, and a downdraft under every cell that takes height away when you can least spare it.
export default {
  id: 'cinder-squall',
  order: 4,
  name: 'Cinder Squall',
  summary: 'Ash-grey squall cells: gusts, a swinging wind, and sinking air under every one of them.',
  windKtAdd: 4,
  windKtMul: 1,
  veerDeg: 35,
  gustKt: 10,
  gustPeriodSec: 7,
  downdraftMs: 3.5,
  payMul: 1.45,
  // Drawn only: a line of dark towering cells off the lava plain, grey rain hanging under each one.
  sky: { gather: 'squall-line', clouds: 18, scatter: 0.15, baseM: 1500, widthM: 2300, puff: 0.7, stretch: 1, towers: true, shade: 0.5, driftMs: 6, rain: 1, dust: 0, tint: '#5d646c', tintAmount: 0.38 },
};
