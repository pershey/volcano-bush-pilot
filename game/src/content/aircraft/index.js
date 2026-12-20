// Every aircraft in the Airlift hangar, one file each, in the order they unlock.
// The count shown on the title screen is this list's length.
import tolvarPackmule from './tolvar-packmule.js';
import kessaSprite from './kessa-sprite.js';
import orrinLonghaul from './orrin-longhaul.js';
import haskBulkhead from './hask-bulkhead.js';
import varnCinderjack from './varn-cinderjack.js';
import sallowGull from './sallow-gull.js';

export const AIRCRAFT = [tolvarPackmule, kessaSprite, orrinLonghaul, haskBulkhead, varnCinderjack, sallowGull];

export function aircraftById(id) {
  return AIRCRAFT.find((aircraft) => aircraft.id === id) ?? null;
}
