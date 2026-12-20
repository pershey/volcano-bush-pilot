// Every airfield on Kalderra, one file each. The count shown on the title screen is this list's length.
import sallowField from './sallow-field.js';
import ostrelGrass from './ostrel-grass.js';
import haskStrip from './hask-strip.js';
import tarnShore from './tarn-shore.js';
import brinePoint from './brine-point.js';
import cinderFlats from './cinder-flats.js';

export const AIRFIELDS = [sallowField, ostrelGrass, haskStrip, tarnShore, brinePoint, cinderFlats];

export function airfieldById(id) {
  return AIRFIELDS.find((field) => field.id === id) ?? null;
}
