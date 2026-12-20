// Every named place on Kalderra, one file each: the mini-map labels and the scenery are built from this list.
import mountVarn from './mount-varn.js';
import portSallow from './port-sallow.js';
import ostrel from './ostrel.js';
import hask from './hask.js';
import brinePointLight from './brine-point-light.js';
import greywaterBridge from './greywater-bridge.js';
import greywaterGorge from './greywater-gorge.js';
import tarnLake from './tarn-lake.js';
import theCinderFlats from './the-cinder-flats.js';
import haskRidge from './hask-ridge.js';
import saddleRelayMast from './saddle-relay-mast.js';
import kelderFarms from './kelder-farms.js';
import wreckSands from './wreck-sands.js';

export const PLACES = [mountVarn, portSallow, ostrel, hask, brinePointLight, greywaterBridge, greywaterGorge, tarnLake, theCinderFlats, haskRidge, saddleRelayMast, kelderFarms, wreckSands];

export function placeById(id) {
  return PLACES.find((place) => place.id === id) ?? null;
}
