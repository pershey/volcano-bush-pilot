// Front 5: Hask Dry Blow. A dry wind pours down from the northern ridge and sets in from the north,
// strong and steady, so every leg flown north is slow and thirsty and every leg south is quick.
export default {
  id: 'hask-dry-blow',
  order: 5,
  name: 'Hask Dry Blow',
  summary: 'A hard, dry wind out of the north: headwind going up the island, fuel sums that shrink fast.',
  fromDeg: 0,
  windKtAdd: 9,
  windKtMul: 1,
  veerDeg: 0,
  gustKt: 5,
  gustPeriodSec: 18,
  downdraftMs: 0,
  payMul: 1.25,
  // Drawn only: a dry sky of thin high streaks drawn out along the wind, and a low band of blown sand.
  sky: { gather: 'streaks', clouds: 30, scatter: 1, baseM: 3600, widthM: 1600, puff: 0.12, stretch: 4, towers: false, shade: 1, driftMs: 9, rain: 0, dust: 1, tint: '#d2ad72', tintAmount: 0.3 },
};
