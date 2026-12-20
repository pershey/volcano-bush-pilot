// Every decision kind a sortie can list, one file each. The decision desk looks them up here by
// kind; the count shown on the title screen is this list's length.
import landOrGoAround from './land-or-go-around.js';
import pressOrDivert from './press-or-divert.js';
import jettisonOrCarry from './jettison-or-carry.js';
import sampleDeeperOrLeave from './sample-deeper-or-leave.js';
import refuelOrTurnaround from './refuel-or-turnaround.js';

/** All five decision kinds. */
export const DECISIONS = [landOrGoAround, pressOrDivert, jettisonOrCarry, sampleDeeperOrLeave, refuelOrTurnaround];

/** The decision whose id is this kind, or null. */
export function decisionByKind(kind) {
  return DECISIONS.find((decision) => decision.id === kind) ?? null;
}
