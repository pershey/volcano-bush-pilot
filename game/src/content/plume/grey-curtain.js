// Plume stage 2: the Grey Curtain. The column has turned over and ash is falling in a widening ring.
// A sortie names one stage; the plume clock grows the footprint from radiusKm by growthKmPerMin.
export default {
  id: 'grey-curtain',
  order: 2,
  name: 'Grey Curtain',
  radiusKm: 2.2,
  growthKmPerMin: 0.26,
  ceilingM: 2400,
  ashDensity: 0.45,
  driftDeg: 120,
  driftKmPerMin: 0.05,
  visibilityKm: 9,
  skyTint: '#b9a48c',
  note: 'Ash falls like slow snow. Strips close from the crater outward: Cinder Flats first, Sallow Field last.',
};
