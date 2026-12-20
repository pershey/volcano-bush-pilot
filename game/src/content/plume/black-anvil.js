// Plume stage 3: the Black Anvil. The column flattens against the inversion and spreads a dark shelf.
// A sortie names one stage; the plume clock grows the footprint from radiusKm by growthKmPerMin.
export default {
  id: 'black-anvil',
  order: 3,
  name: 'Black Anvil',
  radiusKm: 2.8,
  growthKmPerMin: 0.28,
  ceilingM: 2900,
  ashDensity: 0.62,
  driftDeg: 125,
  driftKmPerMin: 0.07,
  visibilityKm: 7,
  skyTint: '#8c7763',
  note: 'The top of the plume spreads flat and dark. Ash falls out of the shelf far from the crater.',
};
