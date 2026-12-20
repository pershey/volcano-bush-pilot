// A scripted playthrough for the headless check (?autoplay=1). It plays the game the way a player
// would move through it: the title, Enter to the hangar, Enter to the briefing, Enter to fly, then the
// autopilot flies the sortie at many times real speed, and the run ends in the debrief. Each step is
// logged, and the result is left on window.__kalderraPlaythrough for tools/playthrough.mjs to read.
import { simulateSession } from './flightSession.js';

const SPEED_UP_SEC_PER_FRAME = 0.4;
const SORTIE_LIMIT_SEC = 900;

/** Start the scripted playthrough on a running game. */
export function runAutoplay(game) {
  const result = { done: false, ok: false, log: [] };
  globalThis.__kalderraPlaythrough = result;
  const say = (text) => result.log.push(`[${game.timeSec.toFixed(1)}s] ${text}`);
  const pressEnter = () => globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }));
  const steps = [
    { want: 'title', then: () => { say(`title: ${game.counts.map((count) => `${count.n} ${count.label}`).join(', ')}`); pressEnter(); } },
    { want: 'hangar', then: () => { say(`hangar: ${game.session.run.sortie.title} in the ${game.session.run.aircraft.name}`); pressEnter(); } },
    { want: 'briefing', then: () => { say(`briefing: strip closes in ${Math.round(game.session.run.stripClosesInSec)} s`); pressEnter(); } },
    { want: 'flight', then: () => { say('flight: autopilot has the aircraft'); game.session.autopilotOn = true; } },
  ];
  let index = 0;
  let waited = 0;
  let lastStage = -1;
  game.onFrame = () => {
    waited += 1;
    if (index < steps.length) {
      if (game.mode === steps[index].want && waited > 20) {
        steps[index].then();
        index += 1;
        waited = 0;
      } else if (waited > 900) {
        finish(false, `stuck waiting for the ${steps[index].want} screen (mode is ${game.mode})`);
      }
      return;
    }
    const run = game.session.run;
    if (game.mode === 'flight') {
      game.session.autopilotOn = true;
      simulateSession(game.session, SPEED_UP_SEC_PER_FRAME);
      if (run.mission.stageIndex !== lastStage) {
        lastStage = run.mission.stageIndex;
        say(`stage ${lastStage + 1}: ${run.mission.stages[Math.min(lastStage, run.mission.stages.length - 1)].def.title} at ${Math.round(run.timeSec)} s, fuel ${Math.round(run.flight.fuelL)} L`);
      }
      if (run.timeSec > SORTIE_LIMIT_SEC && !run.over) finish(false, `sortie still running after ${SORTIE_LIMIT_SEC} s of flight`);
    } else if (game.mode === 'debrief') {
      const board = game.page.screens.querySelector('.panel');
      say(`debrief: ${run.over}; ${run.overReason}`);
      if (run.landing) say(`landing: ${run.landing.grade}; ${run.landing.sentence}`);
      if (run.crash) say(`crash: ${run.crash.headline}`);
      say(`pay ${Math.round(run.payKr)} kr, medals ${run.medals.map((medal) => medal.name).join(', ') || 'none'}`);
      finish(Boolean(board), board ? 'played title, hangar, briefing, flight and debrief' : 'debrief screen did not appear');
    }
  };

  function finish(ok, text) {
    say(text);
    result.ok = ok;
    result.done = true;
    game.onFrame = null;
  }
  return result;
}
