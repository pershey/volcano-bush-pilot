// Every refit the Sallow Field hangar can fit, one file each, grouped by slot.
// The count shown on the title screen is this list's length.
import cycloneAshFilter from './cyclone-ash-filter.js';
import sevenfoldHeads from './sevenfold-heads.js';
import leanMixtureKit from './lean-mixture-kit.js';
import sealedIgnitionHarness from './sealed-ignition-harness.js';
import pressureFedCarburettor from './pressure-fed-carburettor.js';
import droopedLeadingEdge from './drooped-leading-edge.js';
import spadeAilerons from './spade-ailerons.js';
import broadChordElevator from './broad-chord-elevator.js';
import croppedTipPanels from './cropped-tip-panels.js';
import bareMetalStripDown from './bare-metal-strip-down.js';
import wingtipTanks from './wingtip-tanks.js';
import cabinBladderCell from './cabin-bladder-cell.js';
import ferryTankCradle from './ferry-tank-cradle.js';
import heatedPitotProbe from './heated-pitot-probe.js';
import radarAltimeterSet from './radar-altimeter-set.js';
import fuelRangePlotter from './fuel-range-plotter.js';
import exhaustTempGauge from './exhaust-temp-gauge.js';
import servoStickBoost from './servo-stick-boost.js';
import tundraTyres from './tundra-tyres.js';
import discBrakeKit from './disc-brake-kit.js';
import sprungSteelLegs from './sprung-steel-legs.js';
import rollerFloor from './roller-floor.js';
import bellyPod from './belly-pod.js';
import cargoSlingHook from './cargo-sling-hook.js';

export const REFITS = [
  cycloneAshFilter,
  sevenfoldHeads,
  leanMixtureKit,
  sealedIgnitionHarness,
  pressureFedCarburettor,
  droopedLeadingEdge,
  spadeAilerons,
  broadChordElevator,
  croppedTipPanels,
  bareMetalStripDown,
  wingtipTanks,
  cabinBladderCell,
  ferryTankCradle,
  heatedPitotProbe,
  radarAltimeterSet,
  fuelRangePlotter,
  exhaustTempGauge,
  servoStickBoost,
  tundraTyres,
  discBrakeKit,
  sprungSteelLegs,
  rollerFloor,
  bellyPod,
  cargoSlingHook,
];

export function refitById(id) {
  return REFITS.find((refit) => refit.id === id) ?? null;
}
