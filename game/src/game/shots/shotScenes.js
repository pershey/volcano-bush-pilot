// Screenshot scenes. Each scene puts the real game into a moment worth photographing and lets it run:
// a late sortie resumed at its last stage with the fuel, the damage and the ash clock it would have by
// then, flown down final by the autopilot; a cockpit approach at dawn; the hangar; the debrief after an
// autopilot landing. Nothing is drawn specially for a scene. Every number on screen is the state of the
// simulation at the moment the picture is taken. Open with ?shot=<name>.
import { simulateSession } from '../flightSession.js';
import { runwayRelative } from '../../1-complete-flight-game/runwayAndTargetRings.js';

const SETTLE_FRAMES = 45;

export const SHOT_SCENES = {
  // Sortie 9 of 12 at its last stage: heavy, hurt, short of fuel, on short final to Sallow 30 with the
  // ash close behind. The autopilot leaves the land-or-go-around question open to its last seconds,
  // as a pilot may, so the picture is taken with the runway close and the question still on the panel.
  cover: (game) => {
    const run = game.actions.fly('last-lift-from-hask', {
      fromStage: 3,
      finalM: 4200,
      autopilot: true,
      front: 'varn-fall-wind',
      carry: { fuelL: 24, closesInSec: 185, flownSec: 742, cargoKg: 410, failures: ['ash-choked-intake', 'wrinkled-left-wing', 'cracked-gear-leg'] },
    });
    game.session.autopilot.decideUnderSec = 1;
    flyDownFinal(game, run, -240, 2.6);
  },
  // Sortie 1 at its last stage, from the pilot's seat: a clean dawn approach in the Packmule, held the
  // same way while the question is still open.
  cockpit: (game) => {
    const run = game.actions.fly('first-light-mail', { fromStage: 2, finalM: 4200, autopilot: true, view: 'cockpit', carry: { fuelL: 22, clockSec: 270, flownSec: 270, cargoKg: 0 } });
    game.session.autopilot.decideUnderSec = 1;
    flyDownFinal(game, run, -300, 2.6);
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
  scene(game);
  let frames = 0;
  game.onFrame = () => {
    frames += 1;
    if (frames === SETTLE_FRAMES && game.mode === 'flight') game.session.paused = true;
    if (frames === SETTLE_FRAMES + 3) {
      game.onFrame = null;
      globalThis.__kalderraShotReady = true;
    }
  };
  return true;
}

function flyDownFinal(game, run, untilPastThresholdM, holdUnderSec = 0) {
  const field = run.landingField;
  for (let guard = 0; guard < 600 && !run.over; guard++) {
    const rel = runwayRelative(field, run.flight.pos.x, run.flight.pos.z);
    if (rel.pastThresholdM >= untilPastThresholdM) break;
    // Hold while the sortie's question is still open, with holdUnderSec left to answer it.
    if (holdUnderSec > 0 && run.desk.open && run.desk.open.kind === 'land-or-go-around' && run.desk.open.secondsLeft < holdUnderSec) break;
    simulateSession(game.session, 0.25);
  }
  game.session.paused = true;
}
