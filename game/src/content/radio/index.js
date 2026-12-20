// Every radio line, one file each. The game picks among the lines whose on matches the event, by weight.
import dispatchSortieStart from './dispatch-sortie-start.js';
import observatorySortieStart from './observatory-sortie-start.js';
import towerTakeoff from './tower-takeoff.js';
import dispatchStageStart from './dispatch-stage-start.js';
import dispatchGateCleared from './dispatch-gate-cleared.js';
import dispatchGateMissed from './dispatch-gate-missed.js';
import clinicCrateOnTarget from './clinic-crate-on-target.js';
import clinicCrateWide from './clinic-crate-wide.js';
import clinicPickupLoaded from './clinic-pickup-loaded.js';
import observatoryPlumeEdge from './observatory-plume-edge.js';
import observatoryPlumeInside from './observatory-plume-inside.js';
import towerStripClosingSoon from './tower-strip-closing-soon.js';
import towerStripClosed from './tower-strip-closed.js';
import mechanicFuelBingo from './mechanic-fuel-bingo.js';
import dispatchFuelReserve from './dispatch-fuel-reserve.js';
import mechanicFuelOut from './mechanic-fuel-out.js';
import mechanicDamageTaken from './mechanic-damage-taken.js';
import towerStallWarning from './tower-stall-warning.js';
import mechanicOverspeed from './mechanic-overspeed.js';
import dispatchDecisionOffered from './dispatch-decision-offered.js';
import dispatchDecisionTaken from './dispatch-decision-taken.js';
import towerFinalApproach from './tower-final-approach.js';
import lightFinalApproach from './light-final-approach.js';
import towerGoAround from './tower-go-around.js';
import towerTouchdownSmooth from './tower-touchdown-smooth.js';
import mechanicTouchdownFirm from './mechanic-touchdown-firm.js';
import mechanicTouchdownHard from './mechanic-touchdown-hard.js';
import lightCrash from './light-crash.js';
import dispatchSortieComplete from './dispatch-sortie-complete.js';
import dispatchSortieFailed from './dispatch-sortie-failed.js';

export const RADIO_LINES = [
  dispatchSortieStart,
  observatorySortieStart,
  towerTakeoff,
  dispatchStageStart,
  dispatchGateCleared,
  dispatchGateMissed,
  clinicCrateOnTarget,
  clinicCrateWide,
  clinicPickupLoaded,
  observatoryPlumeEdge,
  observatoryPlumeInside,
  towerStripClosingSoon,
  towerStripClosed,
  mechanicFuelBingo,
  dispatchFuelReserve,
  mechanicFuelOut,
  mechanicDamageTaken,
  towerStallWarning,
  mechanicOverspeed,
  dispatchDecisionOffered,
  dispatchDecisionTaken,
  towerFinalApproach,
  lightFinalApproach,
  towerGoAround,
  towerTouchdownSmooth,
  mechanicTouchdownFirm,
  mechanicTouchdownHard,
  lightCrash,
  dispatchSortieComplete,
  dispatchSortieFailed,
];
