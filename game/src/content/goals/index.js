// Every goal kind a sortie stage can name, one file each. The mission runner looks goals up here by
// kind; the count shown on the title screen is this list's length.
import ringGates from './ring-gates.js';
import airdrop from './airdrop.js';
import precisionLanding from './precision-landing.js';
import medevacPickup from './medevac-pickup.js';
import plumeSample from './plume-sample.js';
import surveyOrbit from './survey-orbit.js';
import lowPass from './low-pass.js';
import ferryClimb from './ferry-climb.js';
import deadStick from './dead-stick.js';

/** All nine goal kinds. */
export const GOALS = [ringGates, airdrop, precisionLanding, medevacPickup, plumeSample, surveyOrbit, lowPass, ferryClimb, deadStick];

/** The goal whose id is this stage kind, or null. */
export function goalByKind(kind) {
  return GOALS.find((goal) => goal.id === kind) ?? null;
}
