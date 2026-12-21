// Kalderra Airlift: entry point. The imports below are the game's table of contents, one file for each
// thing a flight game has to be, in the order a pilot would ask for them: is it a complete flight game,
// is there depth in it, does it feel right, does it look like one made thing. Then the assembly.
import { viewPose } from './1-complete-flight-game/chaseAndCockpitView.js';
import { buildTerrainMesh } from './1-complete-flight-game/recognisableTerrain.js';
import { drawLitInstrumentPanel } from './1-complete-flight-game/litInstrumentPanel.js';
import { buildRunway, buildTargetRing, glidePathReading } from './1-complete-flight-game/runwayAndTargetRings.js';
import { buildAltitudeSpeedHeadingHud } from './1-complete-flight-game/altitudeSpeedHeadingHud.js';
import { touchdownPrediction } from './1-complete-flight-game/flightPathMarker.js';
import { judgeThrottleDiscipline } from './2-fun-and-depth/throttleDiscipline.js';
import { judgeTurnDiscipline } from './2-fun-and-depth/turnDiscipline.js';
import { startMissionWithDifferentGoals } from './2-fun-and-depth/12MissionsWith9DifferentGoals.js';
import { planFuel } from './2-fun-and-depth/fuelPlanning.js';
import { watchDamageThatChangesHandling } from './2-fun-and-depth/16DamageFailuresOn10PartsChangeHandling.js';
import { openSortieDecisions } from './2-fun-and-depth/5SortieDecisionsWithACost.js';
import { startAshPlumeClock } from './2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';
import { startWeatherFront } from './2-fun-and-depth/5WeatherFrontsMake60Flights.js';
import { answerControls } from './3-feel-and-polish/controlsAnswerAtEverySpeed.js';
import { followWithoutFighting } from './3-feel-and-polish/cameraNeverFightsThePilot.js';
import { readLanding } from './3-feel-and-polish/landingsReadAsWhatHappened.js';
import { readCrash } from './3-feel-and-polish/crashesReadAsWhatHappened.js';
import { soundFromFlight } from './3-feel-and-polish/soundComesFromTheFlight.js';
import { readGamepad } from './3-feel-and-polish/gamepadSticksFlyItSmoothly.js';
import { styleForSortie } from './4-look-and-originality/terrainAndSkyInOneStyle.js';
import { buildAirframe } from './4-look-and-originality/aircraftThatLooksBuilt.js';
import { flyInstruments } from './4-look-and-originality/instrumentsFlownNotDrawn.js';
import { skyForFront, smokeForDamage, sunShadowReachM } from './4-look-and-originality/weatherAndDamageYouCanSee.js';
import { stepFlight } from './3-feel-and-polish/flightModel.js';
import { assembleGame } from './game/assembleGame.js';
import { runShotScene } from './game/shots/shotScenes.js';
import { runAutoplay } from './game/autoplay.js';

const PILLARS = {
  'a complete flight game': { viewPose, buildTerrainMesh, drawLitInstrumentPanel, buildRunway, buildTargetRing, glidePathReading, buildAltitudeSpeedHeadingHud, touchdownPrediction },
  'fun and depth': { judgeThrottleDiscipline, judgeTurnDiscipline, startMissionWithDifferentGoals, planFuel, watchDamageThatChangesHandling, openSortieDecisions, startAshPlumeClock, startWeatherFront },
  'feel and polish': { answerControls, followWithoutFighting, readLanding, readCrash, soundFromFlight, readGamepad, stepFlight },
  'look and originality': { styleForSortie, buildAirframe, flyInstruments, skyForFront, smokeForDamage, sunShadowReachM },
};

function start() {
  for (const [pillar, parts] of Object.entries(PILLARS)) {
    for (const [name, part] of Object.entries(parts)) {
      if (typeof part !== 'function') console.error(`main: ${pillar} is missing ${name}`);
    }
  }
  const game = assembleGame({
    stage: document.getElementById('stage'),
    canvas: document.getElementById('view'),
    hud: document.getElementById('hud'),
    screens: document.getElementById('screens'),
  });
  game.pillars = PILLARS;
  const query = new URLSearchParams(globalThis.location.search);
  if (query.has('shot')) runShotScene(game, query.get('shot'));
  else if (query.has('autoplay')) runAutoplay(game);
  globalThis.kalderra = game;
}

start();
