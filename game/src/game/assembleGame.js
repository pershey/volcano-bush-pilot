// Assembles the game: content, world, stage, HUD, the flight session and the screens, and runs the one
// loop that moves between them. The flow is title, hangar, briefing, flight, debrief and round again;
// every arrow in that flow is one of the actions below, and the screens only ever call those actions.
import { CONTENT, checkContent, nextSortieFor } from './gameContent.js';
import { countContent } from './contentCounts.js';
import { buildWorld, styleWorldForSortie, animateWorld } from './world/buildWorld.js';
import { createStageView, frameViewFor, renderStage, orbitCamera } from './stageView.js';
import { buildFlightHud } from './hud/flightHud.js';
import { createFlightSession, beginSession, stepSession, showSessionParked } from './flightSession.js';
import { summariseRun } from './flight/sortieRunner.js';
import { listenToPilot } from './flight/pilotInput.js';
import { createFlightSynth, hushFlightSound } from './sound/flightSynth.js';
import { loadProgress, recordSortieResult } from './progress/saveSlots.js';
import { showTitleScreen } from './screens/titleScreen.js';
import { showHangarScreen } from './screens/hangarScreen.js';
import { showBriefingScreen } from './screens/briefingScreen.js';
import { showDebriefScreen } from './screens/debriefScreen.js';
import { pressScreenKeysFromPad } from './screens/padOnScreens.js';
import { ASH_RULE, ASH_WIN, ASH_LOSE, startAshPlumeClock, advanceAshClock } from '../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';

/** Build everything on the page's elements and start the loop. Returns the game object. */
export function assembleGame(page) {
  const problems = checkContent(CONTENT);
  for (const problem of problems) console.error(`content: ${problem}`);
  const game = {
    name: 'KALDERRA AIRLIFT',
    content: CONTENT,
    counts: countContent(CONTENT),
    progress: loadProgress(),
    rule: ASH_RULE,
    win: ASH_WIN.replace('WIN: ', ''),
    lose: ASH_LOSE.replace('LOSE: ', ''),
    lastRun: null,
    mode: 'boot',
    timeSec: 0,
    actions: {},
  };
  const world = buildWorld(CONTENT);
  const view = createStageView(page.canvas, page.stage);
  const hud = buildFlightHud(page.hud, game, world);
  const session = createFlightSession(game, world, view, hud);
  session.sound = createFlightSynth(globalThis);
  const input = listenToPilot(globalThis);
  const padOnScreens = { down: null };
  let screen = null;
  let lastFlight = null;
  let titleClock = null;

  const show = (mode, open) => {
    if (screen) screen.close();
    page.screens.replaceChildren();
    game.mode = mode;
    const flying = mode === 'flight';
    page.hud.hidden = !flying;
    page.screens.hidden = flying;
    page.hud.classList.toggle('cockpit', false);
    input.enabled = flying;
    if (!flying) hushFlightSound(session.sound);
    input.held.clear();
    input.taps.length = 0;
    frameViewFor(view, mode);
    screen = open ? open() : null;
  };

  game.actions.openTitle = () => {
    const stage = CONTENT.PLUME_STAGES[Math.min(2, CONTENT.PLUME_STAGES.length - 1)];
    styleWorldForSortie(world, 'day', stage);
    titleClock = startAshPlumeClock(stage, 2, world.crater);
    show('title', () => showTitleScreen(page.screens, game));
  };
  game.actions.openHangar = (sortieId) => {
    const id = sortieId ?? (session.run && game.mode !== 'title' ? session.run.sortie.id : nextSortieFor(game.progress).id);
    beginSession(session, id, {});
    show('hangar', () => showHangarScreen(page.screens, game, { sortieId: id }));
  };
  game.actions.openBriefing = (sortieId) => {
    const run = beginSession(session, sortieId, {});
    show('briefing', () => showBriefingScreen(page.screens, game, { sortieId, closesInSec: run.stripClosesInSec }));
  };
  game.actions.fly = (sortieId, options = {}) => {
    lastFlight = { sortieId, options };
    beginSession(session, sortieId, options);
    show('flight', null);
    return session.run;
  };
  game.actions.retry = () => {
    if (lastFlight) game.actions.fly(lastFlight.sortieId, lastFlight.options);
  };
  game.actions.flyNext = () => {
    game.actions.openBriefing(nextSortieFor(game.progress).id);
  };
  game.actions.debrief = () => {
    game.lastRun = session.run;
    recordSortieResult(game.progress, summariseRun(session.run));
    show('debrief', () => showDebriefScreen(page.screens, game, { run: session.run }));
  };

  let last = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000 || 0.016));
    last = now;
    game.timeSec += dt;
    if (game.mode === 'flight') padOnScreens.down = null;
    else pressScreenKeysFromPad(padOnScreens);
    if (game.mode === 'flight') {
      page.hud.classList.toggle('cockpit', session.viewId === 'cockpit');
      const result = stepSession(session, dt, game.timeSec, input);
      if (result === 'over') game.actions.debrief();
      else if (result === 'retry') game.actions.retry();
      else if (result === 'quit') game.actions.openHangar(session.run.sortie.id);
    } else if (game.mode === 'title') {
      advanceAshClock(titleClock, dt * 0.2);
      orbitCamera(view.camera, { x: world.crater.x * 0.4, y: 0, z: world.crater.z * 0.4 }, 9800, 1500, 2.2 + game.timeSec * 0.02, 500);
      animateWorld(world, titleClock, view.camera, game.timeSec);
    } else if (game.mode !== 'boot') {
      showSessionParked(session, dt, game.timeSec, game.mode !== 'debrief');
    }
    renderStage(view, world.scene);
    if (game.onFrame) game.onFrame(dt);
    globalThis.requestAnimationFrame(frame);
  };

  game.world = world;
  game.view = view;
  game.session = session;
  game.sound = session.sound;
  game.hud = hud;
  game.page = page;
  game.contentProblems = problems;
  game.actions.openTitle();
  globalThis.requestAnimationFrame(frame);
  return game;
}
