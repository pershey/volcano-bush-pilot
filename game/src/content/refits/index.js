// Every refit the Sallow Field hangar can fit, one file each, grouped by slot.
// The count shown on the title screen is this list's length.
import cycloneAshFilter from './cyclone-ash-filter.js';
import sevenfoldHeads from './sevenfold-heads.js';
import leanMixtureKit from './lean-mixture-kit.js';
import droopedLeadingEdge from './drooped-leading-edge.js';
import spadeAilerons from './spade-ailerons.js';
import wingtipTanks from './wingtip-tanks.js';
import cabinBladderCell from './cabin-bladder-cell.js';
import heatedPitotProbe from './heated-pitot-probe.js';
import radarAltimeterSet from './radar-altimeter-set.js';
import fuelRangePlotter from './fuel-range-plotter.js';
import tundraTyres from './tundra-tyres.js';
import discBrakeKit from './disc-brake-kit.js';
import rollerFloor from './roller-floor.js';
import bellyPod from './belly-pod.js';

export const REFITS = [
  cycloneAshFilter,
  sevenfoldHeads,
  leanMixtureKit,
  droopedLeadingEdge,
  spadeAilerons,
  wingtipTanks,
  cabinBladderCell,
  heatedPitotProbe,
  radarAltimeterSet,
  fuelRangePlotter,
  tundraTyres,
  discBrakeKit,
  rollerFloor,
  bellyPod,
];

export function refitById(id) {
  return REFITS.find((refit) => refit.id === id) ?? null;
}
