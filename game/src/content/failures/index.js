// Every failure that can strike an Airlift aircraft, one file each; a part can fail in more than one way.
// The count shown on the title screen is this list's length.
import ashChokedIntake from './ash-choked-intake.js';
import wrinkledLeftWing from './wrinkled-left-wing.js';
import bentRightAileron from './bent-right-aileron.js';
import cookedElevatorHinge from './cooked-elevator-hinge.js';
import rudderFlutter from './rudder-flutter.js';
import crackedGearLeg from './cracked-gear-leg.js';
import ashPluggedPitot from './ash-plugged-pitot.js';
import oilStreakedWindscreen from './oil-streaked-windscreen.js';
import unportedFuelPickup from './unported-fuel-pickup.js';
import jammedFlapTrack from './jammed-flap-track.js';
import poppedWingRivets from './popped-wing-rivets.js';
import scorchedFuelCell from './scorched-fuel-cell.js';
import gravelCutTyre from './gravel-cut-tyre.js';
import stretchedRudderCable from './stretched-rudder-cable.js';
import ashFrostedWindscreen from './ash-frosted-windscreen.js';
import burntExhaustValve from './burnt-exhaust-valve.js';

export const FAILURES = [
  ashChokedIntake,
  wrinkledLeftWing,
  bentRightAileron,
  cookedElevatorHinge,
  rudderFlutter,
  crackedGearLeg,
  ashPluggedPitot,
  oilStreakedWindscreen,
  unportedFuelPickup,
  jammedFlapTrack,
  poppedWingRivets,
  scorchedFuelCell,
  gravelCutTyre,
  stretchedRudderCable,
  ashFrostedWindscreen,
  burntExhaustValve,
];

export function failureById(id) {
  return FAILURES.find((failure) => failure.id === id) ?? null;
}
