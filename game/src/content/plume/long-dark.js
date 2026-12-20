// Plume stage 5: the Long Dark. The plume covers most of the island and noon looks like dusk.
// A sortie names one stage; the plume clock grows the footprint from radiusKm by growthKmPerMin.
export default {
  id: 'long-dark',
  order: 5,
  name: 'Long Dark',
  radiusKm: 3.8,
  growthKmPerMin: 0.44,
  ceilingM: 3600,
  ashDensity: 0.95,
  driftDeg: 135,
  driftKmPerMin: 0.11,
  visibilityKm: 4,
  skyTint: '#3a291d',
  note: 'Lights on at midday. Sallow Field is the last strip open, and not for long.',
};
