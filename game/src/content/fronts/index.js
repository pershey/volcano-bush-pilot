// Every weather front the island can throw at a sortie, one file each, listed by order. The first,
// Settled Air, is the default and changes nothing; the briefing lets the pilot pick a harder one.
import settledAir from './settled-air.js';
import ostrelOnshore from './ostrel-onshore.js';
import varnFallWind from './varn-fall-wind.js';
import cinderSquall from './cinder-squall.js';
import haskDryBlow from './hask-dry-blow.js';

export const FRONTS = [settledAir, ostrelOnshore, varnFallWind, cinderSquall, haskDryBlow].sort((a, b) => a.order - b.order);

export function frontById(id) {
  return FRONTS.find((front) => front.id === id) ?? null;
}
