// The flight HUD, assembled. One call builds every panel on the 1280 x 800 stage and one call a frame
// refreshes them all from the run. The panels sit small in the corners and leave the view open: the rule
// as a headline over the sky, the mission and the ash clock top left, fuel, damage, the decision and the
// disciplines top right, the island map, the lit instrument row and the controls board along the bottom.
// In order: the rule, the mission, the ash clock, the island map, altitude speed
// and heading, the AHEAD tag and the flight path marker, fuel, damage, the decision, the two disciplines, the lit instrument row,
// the corner boards, the control strip and the content band. The instruments are flown first and the
// numbers on the HUD are read off them, so a needle and its number always agree.
import { buildAltitudeSpeedHeadingHud } from '../../1-complete-flight-game/altitudeSpeedHeadingHud.js';
import { createLitInstrumentPanel, drawLitInstrumentPanel } from '../../1-complete-flight-game/litInstrumentPanel.js';
import { createFlownInstruments, flyInstruments } from '../../4-look-and-originality/instrumentsFlownNotDrawn.js';
import { ASH_RULE, ASH_WIN, ASH_LOSE } from '../../2-fun-and-depth/ashPlumeClockCloses6Airstrips.js';
import { viewName } from '../../1-complete-flight-game/chaseAndCockpitView.js';
import { createIslandMap, drawIslandMap } from './islandMap.js';
import { buildMissionPanel } from './missionPanel.js';
import { buildAshClockPanel } from './ashClockPanel.js';
import { buildFuelPanel } from './fuelPanel.js';
import { buildDamagePanel } from './damagePanel.js';
import { buildDecisionPanel } from './decisionPanel.js';
import { buildDisciplinePanel } from './disciplinePanel.js';
import { buildAheadTag } from './aheadTag.js';
import { buildPathMarker } from './pathMarker.js';
import { lightApproachSlopes } from '../world/buildWorld.js';
import { buildRadioBoard, buildFeelBoard } from './cornerBoards.js';
import { keyGuideWithView, gamepadIsConnected } from '../flight/pilotInput.js';
import { soundIsOn } from '../sound/flightSynth.js';
import { countBandText } from '../contentCounts.js';
import { el, setText, panel } from './dom.js';

const STAGE = { width: 1280, height: 800 };

/** Build the whole HUD under a root element. Returns { update(run, camera, view, gate), setPaused }. */
export function buildFlightHud(root, game, world) {
  const veil = el('div', 'hud-ash-veil', null, root);
  const rule = el('div', 'hud-rule', null, root);
  el('div', 'hud-rule-name', game.name, rule);
  const ruleLines = el('div', 'hud-rule-lines', null, rule);
  // The rule is one string; its first sentence is the headline over the view and the rest reads under it.
  // The space stays at the end of the headline so the element's text is still the rule word for word.
  const ruleText = el('div', 'hud-rule-text', null, ruleLines);
  const cut = ASH_RULE.indexOf('. ') + 2;
  el('span', 'hud-rule-head', cut > 1 ? ASH_RULE.slice(0, cut) : ASH_RULE, ruleText);
  if (cut > 1) el('span', 'hud-rule-then', ASH_RULE.slice(cut), ruleText);
  const ends = el('div', 'hud-rule-ends', null, ruleLines);
  const win = el('div', '', null, ends);
  el('b', '', 'WIN ', win);
  win.append(ASH_WIN.replace('WIN: ', ''));
  const lose = el('div', '', null, ends);
  el('b', 'lose', 'LOSE ', lose);
  lose.append(ASH_LOSE.replace('LOSE: ', ''));
  // The weather front flown and the wind it is blowing right now, read from the run each frame.
  const weather = el('div', 'hud-rule-weather', null, rule);
  const weatherFront = el('div', 'hud-rule-front', '', weather);
  const weatherWind = el('div', 'hud-rule-wind', '', weather);

  const left = el('div', 'hud-left', null, root);
  const right = el('div', 'hud-right', null, root);
  const updateMission = buildMissionPanel(left, game.content.SORTIES.length, game.content.GOALS.length);
  const updateAshClock = buildAshClockPanel(left);
  const mapPanel = panel(root, 'hud-map', 'ISLAND MAP');
  mapPanel.board.title = `${world.island.name} island map`;
  const mapCanvas = el('canvas', '', null, mapPanel.board);
  const updateFuel = buildFuelPanel(right);
  const updateDamage = buildDamagePanel(right);
  const updateDecision = buildDecisionPanel(right, game.content.decisionsByKind);
  const updateDiscipline = buildDisciplinePanel(right);

  const readouts = buildAltitudeSpeedHeadingHud(el('div', 'hud-asr', null, root));
  const updatePathMarker = buildPathMarker(root, STAGE);
  const updateAhead = buildAheadTag(root, STAGE);
  const instrumentHolder = el('div', 'hud-instruments', null, root);
  const instrumentCanvas = el('canvas', '', null, instrumentHolder);
  const instruments = createLitInstrumentPanel(instrumentCanvas);
  const updateRadio = buildRadioBoard(root);
  const updateFeel = buildFeelBoard(root);

  // The control strip names the keys, or the pad's sticks and buttons once a gamepad is connected.
  const strip = el('div', 'hud-strip', null, root);
  let stripItems = [];
  let stripOnPad = null;
  const fillStrip = (onPad) => {
    strip.replaceChildren();
    stripItems = keyGuideWithView('', true, onPad).map((entry) => {
      const item = el('span', '', null, strip);
      el('span', 'key', entry.keys, item);
      return el('span', entry.does.startsWith('VIEW') ? 'view' : '', entry.does, item);
    });
    stripOnPad = onPad;
  };
  fillStrip(false);
  el('div', 'hud-band', countBandText(game.counts), root);
  const paused = el('div', 'panel hud-pause', 'PAUSED \u00b7 P TO RESUME', root);
  paused.hidden = true;

  let map = null;
  let flown = null;
  let flownFor = null;

  return {
    setPaused(on) {
      paused.hidden = !on;
    },
    update(run, camera, view, gate, dt, timeSec) {
      // The view is written on the root so the stylesheet can fold the HUD further in the cockpit.
      const viewId = String(view ?? 'chase');
      if (root.dataset.view !== viewId) root.dataset.view = viewId;
      if (!map) map = createIslandMap(mapCanvas, world, game.content.PLACES);
      if (flownFor !== run) {
        flown = createFlownInstruments(run.spec);
        flownFor = run;
      }
      const readings = flyInstruments(flown, run.flight, {
        fuelL: run.flight.fuelL,
        maxFuelL: run.spec.maxFuelL,
        reserveL: run.fuel.reserveL,
        targetBearingDeg: run.target ? run.tools.bearingDeg(run.target) : null,
        vibration: run.flight.mods.vibration,
        asiErrorKt: run.flight.mods.asiErrorKt,
        ashInside: run.ash.inside,
      }, dt);
      readings.radarAltimeter = Boolean(run.traits && run.traits.radarAltimeter);
      run.readings = readings;
      readouts.update(readings);
      const wx = run.weather ? run.weather.read : null;
      if (wx) {
        setText(weatherFront, `WEATHER FRONT \u00b7 ${String(wx.frontName).toUpperCase()}`);
        setText(weatherWind, windWords(wx));
      }
      drawLitInstrumentPanel(instruments, readings, timeSec);
      updateMission(run);
      updateAshClock(run);
      drawIslandMap(map, run, run.target);
      updateFuel(run);
      updateDamage(run);
      updateDecision(run);
      updateDiscipline(run);
      const aheadBox = updateAhead(run, camera, gate);
      updatePathMarker(run, camera, gate, aheadBox);
      // The slope lights read from the wheels in flight, the same reading as the AHEAD tag's glide line.
      if (world.runways) {
        const gearM = run.flight.aero ? run.flight.aero.gearHeightM : 0;
        lightApproachSlopes(world, { x: run.flight.pos.x, y: run.flight.pos.y - gearM, z: run.flight.pos.z });
      }
      updateRadio(run, readings);
      updateFeel(run, viewName(view));
      const onPad = gamepadIsConnected();
      if (onPad !== stripOnPad) fillStrip(onPad);
      keyGuideWithView(viewName(view), soundIsOn(), onPad).forEach((entry, index) => setText(stripItems[index], entry.does));
      const ashVeil = Math.min(0.9, run.ash.density * 0.8 + (1 - run.flight.mods.visibility) * 0.5);
      if (Math.abs((veil.__opacity ?? 0) - ashVeil) > 0.01) {
        veil.__opacity = ashVeil;
        veil.style.opacity = ashVeil.toFixed(2);
      }
    },
  };
}

// The wind as a pilot reads it back: where from, the steady wind, the gust peak it reaches, and the
// crosswind on the landing runway right now.
function windWords(wx) {
  const from = String(((Math.round(wx.fromDeg) % 360) + 360) % 360).padStart(3, '0');
  const gust = wx.gustPeakKt > wx.steadyKt + 0.5 ? ` G${Math.round(wx.gustPeakKt)}` : '';
  const cross = wx.crossFrom ? ` \u00b7 CROSS ${Math.abs(Math.round(wx.crosswindKt))} ${wx.crossFrom}` : '';
  return `WIND ${from}\u00b0 ${Math.round(wx.steadyKt)} KT${gust}${cross}`;
}
