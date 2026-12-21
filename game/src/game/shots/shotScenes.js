// Screenshot scenes. Each scene puts the real game into a moment worth photographing and lets it run:
// a late sortie resumed at its last stage with the fuel, the damage and the ash clock it would have by
// then, flown down final by the autopilot; a cockpit approach at dawn; the hangar; the debrief after an
// autopilot landing. Nothing is drawn specially for a scene. Every number on screen is the state of the
// simulation at the moment the picture is taken. A flight scene is run ahead to a few seconds before
// its moment and then flown in real time up to it, so what the flight leaves in the air (smoke, dust,
// drifting cloud) is in the picture the way a player would see it. Open with ?shot=<name>.
import { simulateSession } from '../flightSession.js';
import { runwayRelative } from '../../1-complete-flight-game/runwayAndTargetRings.js';

const SETTLE_FRAMES = 45;
const LIVE_SEC = 2.4;
const LIVE_FRAMES_MOST = 900;

export const SHOT_SCENES = {
  // Sortie 9 of 12 at its last stage: heavy, hurt, short of fuel, on short final to Sallow 30 with the
  // ash close behind. The autopilot leaves the land-or-go-around question open to its last seconds,
  // as a pilot may, so the picture is taken with the runway close and the question still on the panel.
  cover: (game) => {
    const run = game.actions.fly('last-lift-from-hask', {
      fromStage: 3,
      finalM: 4200,
      autopilot: true,
      view: 'quarter',
      front: 'varn-fall-wind',
      carry: { fuelL: 24, closesInSec: 185, flownSec: 742, cargoKg: 410, failures: ['ash-choked-intake', 'wrinkled-left-wing', 'cracked-gear-leg'] },
    });
    game.session.autopilot.decideUnderSec = 1;
    return flyDownFinal(game, run, -240, 2.6);
  },
  // Sortie 1 at its last stage, from the pilot's seat: a clean dawn approach in the Packmule, held with
  // the approach gate still ahead of the nose and the runway seen through it.
  cockpit: (game) => {
    const run = game.actions.fly('first-light-mail', { fromStage: 2, finalM: 4200, autopilot: true, view: 'cockpit', carry: { fuelL: 22, clockSec: 270, flownSec: 270, cargoKg: 0 } });
    game.session.autopilot.decideUnderSec = 1;
    return flyDownFinal(game, run, -590);
  },
  // The hangar before a sortie: the content tiles, the sortie list, the aircraft and its refits.
  hangar: (game) => {
    game.actions.openHangar('first-light-mail');
    game.session.orbitRad = 1.85;
  },
  // The title: the rule, how you win and lose, how much game there is, and the keys.
  title: (game) => {
    game.actions.openTitle();
  },
  // The briefing before a sortie: the route, the conditions and the weather front the pilot picks.
  briefing: (game) => {
    game.actions.openBriefing('first-ash-sample');
  },
  // The debrief: the autopilot flies the last stage of sortie 1 to a stop, and the game reads the landing back.
  debrief: (game) => {
    const run = game.actions.fly('first-light-mail', { fromStage: 2, finalM: 2400, autopilot: true, carry: { fuelL: 22, clockSec: 270, flownSec: 270, cargoKg: 0 } });
    simulateSession(game.session, 240);
    if (!run.over) run.pilot.brake = true;
    game.session.orbitRad = 2.5;
    game.actions.debrief();
  },
};

/** Run a named scene, let it settle for a few drawn frames, then hold it and say it is ready. */
export function runShotScene(game, name) {
  const scene = SHOT_SCENES[name];
  if (!scene) {
    console.error(`shot: unknown scene ${name}`);
    return false;
  }
  // A flight scene hands back "is this the moment?"; the game flies on in real time until it is.
  const isTheMoment = scene(game);
  let frames = 0;
  let heldAt = 0;
  game.onFrame = () => {
    frames += 1;
    if (heldAt === 0) {
      const flying = typeof isTheMoment === 'function' && game.mode === 'flight';
      if (flying ? frames >= 8 && (isTheMoment() || frames >= LIVE_FRAMES_MOST) : frames >= SETTLE_FRAMES) {
        if (game.mode === 'flight') game.session.paused = true;
        heldAt = frames;
      }
    } else if (frames === heldAt + 3) {
      game.onFrame = null;
      globalThis.__kalderraShotReady = true;
    }
  };
  return true;
}

/**
 * Run the approach ahead to LIVE_SEC before the moment (a distance before the threshold, or the
 * sortie's land-or-go-around question down to holdUnderSec left), and return the test for the moment itself.
 */
function flyDownFinal(game, run, untilPastThresholdM, holdUnderSec = 0) {
  const field = run.landingField;
  const reached = (earlySec) => {
    const rel = runwayRelative(field, run.flight.pos.x, run.flight.pos.z);
    if (rel.pastThresholdM >= untilPastThresholdM - earlySec * Math.hypot(run.flight.vel.x, run.flight.vel.z)) return true;
    // Hold while the sortie's question is still open, with holdUnderSec left to answer it.
    return holdUnderSec > 0 && Boolean(run.desk.open) && run.desk.open.kind === 'land-or-go-around' && run.desk.open.secondsLeft < holdUnderSec + earlySec;
  };
  for (let guard = 0; guard < 4800 && !run.over && !reached(LIVE_SEC); guard++) simulateSession(game.session, 1 / 30);
  return () => run.over || reached(0);
}
