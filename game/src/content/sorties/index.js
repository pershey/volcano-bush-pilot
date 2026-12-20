// Every sortie in the campaign, one file each, in play order. The count shown on the title screen is this list's length.
import firstLightMail from './01-first-light-mail.js';
import bridgeInspection from './02-bridge-inspection.js';
import campersAtTarn from './03-campers-at-tarn.js';
import saddleMastSurvey from './04-saddle-mast-survey.js';
import observatorySupply from './05-observatory-supply.js';
import kelderFeedRun from './06-kelder-feed-run.js';
import firstAshSample from './07-first-ash-sample.js';
import tarnShoreLift from './08-tarn-shore-lift.js';
import lastLiftFromHask from './09-last-lift-from-hask.js';
import capeCourier from './10-cape-courier.js';
import intoTheAnvil from './11-into-the-anvil.js';
import lastLightAtSallow from './12-last-light-at-sallow.js';

export const SORTIES = [
  firstLightMail,
  bridgeInspection,
  campersAtTarn,
  saddleMastSurvey,
  observatorySupply,
  kelderFeedRun,
  firstAshSample,
  tarnShoreLift,
  lastLiftFromHask,
  capeCourier,
  intoTheAnvil,
  lastLightAtSallow,
].sort((a, b) => a.order - b.order);

export function sortieById(id) {
  return SORTIES.find((sortie) => sortie.id === id) ?? null;
}
