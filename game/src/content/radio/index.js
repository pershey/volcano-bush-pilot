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
import mechanicSortieStartWalkround from './mechanic-sortie-start-walkround.js';
import lightTakeoffLamp from './light-takeoff-lamp.js';
import towerStageStartScope from './tower-stage-start-scope.js';
import observatoryStageStartUpdate from './observatory-stage-start-update.js';
import towerGateClearedLine from './tower-gate-cleared-line.js';
import towerGateMissedRound from './tower-gate-missed-round.js';
import mechanicCrateOnTargetChute from './mechanic-crate-on-target-chute.js';
import dispatchCrateWideLedger from './dispatch-crate-wide-ledger.js';
import mechanicPickupLoadedHeavy from './mechanic-pickup-loaded-heavy.js';
import mechanicPlumeEdgeFilters from './mechanic-plume-edge-filters.js';
import mechanicPlumeInsideGauges from './mechanic-plume-inside-gauges.js';
import observatoryStripClosingSoonFront from './observatory-strip-closing-soon-front.js';
import observatoryStripClosedAshfall from './observatory-strip-closed-ashfall.js';
import dispatchStripClosedBoard from './dispatch-strip-closed-board.js';
import dispatchFuelBingoSums from './dispatch-fuel-bingo-sums.js';
import mechanicFuelReserveGentle from './mechanic-fuel-reserve-gentle.js';
import towerFuelOutGlide from './tower-fuel-out-glide.js';
import dispatchDamageTakenForms from './dispatch-damage-taken-forms.js';
import towerDamageTakenGentle from './tower-damage-taken-gentle.js';
import mechanicStallWarningBuffet from './mechanic-stall-warning-buffet.js';
import mechanicDecisionOfferedOpinion from './mechanic-decision-offered-opinion.js';
import towerDecisionTakenNoted from './tower-decision-taken-noted.js';
import mechanicFinalApproachGear from './mechanic-final-approach-gear.js';
import dispatchGoAroundClock from './dispatch-go-around-clock.js';
import mechanicTouchdownSmoothGreased from './mechanic-touchdown-smooth-greased.js';
import towerTouchdownFirmIntact from './tower-touchdown-firm-intact.js';
import towerTouchdownHardHold from './tower-touchdown-hard-hold.js';
import towerCrashCrew from './tower-crash-crew.js';
import towerSortieCompleteLog from './tower-sortie-complete-log.js';
import observatorySortieFailedBreath from './observatory-sortie-failed-breath.js';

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
  mechanicSortieStartWalkround,
  lightTakeoffLamp,
  towerStageStartScope,
  observatoryStageStartUpdate,
  towerGateClearedLine,
  towerGateMissedRound,
  mechanicCrateOnTargetChute,
  dispatchCrateWideLedger,
  mechanicPickupLoadedHeavy,
  mechanicPlumeEdgeFilters,
  mechanicPlumeInsideGauges,
  observatoryStripClosingSoonFront,
  observatoryStripClosedAshfall,
  dispatchStripClosedBoard,
  dispatchFuelBingoSums,
  mechanicFuelReserveGentle,
  towerFuelOutGlide,
  dispatchDamageTakenForms,
  towerDamageTakenGentle,
  mechanicStallWarningBuffet,
  mechanicDecisionOfferedOpinion,
  towerDecisionTakenNoted,
  mechanicFinalApproachGear,
  dispatchGoAroundClock,
  mechanicTouchdownSmoothGreased,
  towerTouchdownFirmIntact,
  towerTouchdownHardHold,
  towerCrashCrew,
  towerSortieCompleteLog,
  observatorySortieFailedBreath,
];
